import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {UsageClient} from './usageClient.js';
import {level, listWindows, percentOf, timeUntil, windowLabel} from './usageModel.js';

const USAGE_PAGE = 'https://claude.ai/settings/usage';
const GAUGE_WIDTH = 44;
const MENU_BAR_WIDTH = 340;

// A horizontal bar of fixed width, filled to the given percentage
const UsageBar = GObject.registerClass(
class UsageBar extends St.Widget {
    _init(width, styleClass) {
        super._init({
            style_class: `claude-usage-bar ${styleClass}`,
            width,
            x_align: Clutter.ActorAlign.CENTER,
        });
        this._fullWidth = width;
        this._fill = new St.Widget({style_class: 'claude-usage-fill'});
        this._fill.add_constraint(new Clutter.BindConstraint({
            source: this,
            coordinate: Clutter.BindCoordinate.HEIGHT,
        }));
        this.add_child(this._fill);
    }

    update(percent, levelName) {
        this._fill.width = Math.round(this._fullWidth * Math.clamp(percent, 0, 100) / 100);
        this._fill.style_class = `claude-usage-fill claude-usage-bg-${levelName}`;
    }
});

// Panel gauge: "5h 42%" with a thin coloured bar below
const Gauge = GObject.registerClass(
class Gauge extends St.BoxLayout {
    _init(caption) {
        super._init({
            style_class: 'claude-usage-gauge',
            y_align: Clutter.ActorAlign.CENTER,
        });
        this.layout_manager.orientation = Clutter.Orientation.VERTICAL;
        this._caption = caption;
        this._label = new St.Label({x_align: Clutter.ActorAlign.CENTER});
        this._bar = new UsageBar(GAUGE_WIDTH, 'claude-usage-panel-bar');
        this.add_child(this._label);
        this.add_child(this._bar);
    }

    update(percent, levelName, showBar) {
        this._label.text = `${this._caption} ${percent < 0 ? '–' : `${percent}%`}`;
        this._label.style_class = levelName === 'critical'
            ? 'claude-usage-gauge-label claude-usage-critical'
            : 'claude-usage-gauge-label';
        this._bar.visible = showBar;
        this._bar.update(percent, levelName);
    }
});

const Indicator = GObject.registerClass(
class Indicator extends PanelMenu.Button {
    _init(extension) {
        super._init(0.5, extension.metadata.name);
        this._extension = extension;
        this._settings = extension.getSettings();
        this._ = extension.gettext.bind(extension);
        this._client = new UsageClient(this._);
        this._result = {data: null, error: '', fetchedAt: null};
        this._loading = false;
        this._timeoutId = 0;

        this._buildPanel();
        this._buildMenu();

        this._settings.connectObject('changed', (_settings, key) => {
            if (key === 'refresh-minutes')
                this._schedule();
            else
                this._sync();
        }, this);
        this.menu.connectObject('open-state-changed', (_menu, open) => {
            // The "resets in" texts are relative to the current time
            if (open)
                this._sync();
        }, this);

        this._sync();
        this._schedule();
        this.refresh();
    }

    destroy() {
        if (this._timeoutId) {
            GLib.source_remove(this._timeoutId);
            this._timeoutId = 0;
        }
        this._settings.disconnectObject(this);
        this.menu.disconnectObject(this);
        this._client.destroy();
        super.destroy();
    }

    // Middle click refreshes instead of opening the menu. Newer Shell versions open
    // it from a click gesture, older ones from vfunc_event, so catch it before both.
    vfunc_captured_event(event) {
        const type = event.type();
        if ((type === Clutter.EventType.BUTTON_PRESS || type === Clutter.EventType.BUTTON_RELEASE) &&
            event.get_button() === Clutter.BUTTON_MIDDLE) {
            if (type === Clutter.EventType.BUTTON_PRESS)
                this.refresh();
            return Clutter.EVENT_STOP;
        }
        return Clutter.EVENT_PROPAGATE;
    }

    refresh() {
        if (this._loading)
            return;
        this._loading = true;
        this._refreshItem.setSensitive(false);
        this._client.fetch().then(result => {
            // null: the indicator was destroyed in the meantime
            if (!result)
                return;
            this._loading = false;
            this._refreshItem.setSensitive(true);
            // Keep what is on screen if there is nothing cached either
            this._result = result.data ? result : {...this._result, error: result.error};
            this._sync();
        }).catch(logError);
    }

    _schedule() {
        if (this._timeoutId)
            GLib.source_remove(this._timeoutId);
        this._timeoutId = GLib.timeout_add_seconds(
            GLib.PRIORITY_DEFAULT, this._settings.get_int('refresh-minutes') * 60, () => {
                this.refresh();
                return GLib.SOURCE_CONTINUE;
            });
    }

    _buildPanel() {
        const _ = this._;
        this._icon = new St.Icon({
            style_class: 'system-status-icon',
            gicon: Gio.icon_new_for_string(
                `${this._extension.path}/icons/speedometer-symbolic.svg`),
        });
        // Translators: short panel label, 5 hours
        this._fiveHour = new Gauge(_('5h'));
        // Translators: short panel label, week
        this._weekly = new Gauge(_('wk'));

        const box = new St.BoxLayout({style_class: 'claude-usage-panel'});
        box.add_child(this._icon);
        box.add_child(this._fiveHour);
        box.add_child(this._weekly);
        this.add_child(box);
    }

    _buildMenu() {
        const _ = this._;
        this._details = new St.BoxLayout({style_class: 'claude-usage-details', x_expand: true});
        this._details.layout_manager.orientation = Clutter.Orientation.VERTICAL;
        const item = new PopupMenu.PopupBaseMenuItem({reactive: false, can_focus: false});
        // Not clickable, but it should not look disabled either
        item.remove_style_pseudo_class('insensitive');
        item.add_child(this._details);
        this.menu.addMenuItem(item);

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        // Not addAction(): the menu should stay open while refreshing
        this._refreshItem = new PopupMenu.PopupMenuItem(_('Refresh'));
        this._refreshItem.activate = () => this.refresh();
        this.menu.addMenuItem(this._refreshItem);
        this.menu.addAction(_('Usage on claude.ai'), () => {
            Gio.AppInfo.launch_default_for_uri(
                USAGE_PAGE, global.create_app_launch_context(0, -1));
        });
        this.menu.addAction(_('Settings'), () => this._extension.openPreferences());
    }

    _level(percent) {
        return level(percent,
            this._settings.get_int('warn-threshold'),
            this._settings.get_int('critical-threshold'));
    }

    _sync() {
        const {data, error} = this._result;
        const showBars = this._settings.get_boolean('show-bars');

        this._icon.visible = !data;
        this._fiveHour.visible = !!data;
        this._weekly.visible = !!data && this._settings.get_boolean('show-weekly');
        for (const [gauge, key] of [[this._fiveHour, 'five_hour'], [this._weekly, 'seven_day']]) {
            const percent = percentOf(data, key);
            gauge.update(percent, this._level(percent), showBars);
            // Dimmed while showing old data after an error
            gauge.opacity = error ? 150 : 255;
        }
        this._syncDetails();
    }

    _syncDetails() {
        const _ = this._;
        const {data, error, fetchedAt} = this._result;
        this._details.destroy_all_children();
        this._addLine(_('Claude usage limits'), 'claude-usage-title');

        if (!data && !error)
            this._addLine(_('Loading…'), 'claude-usage-dim');

        for (const {key, percent, resetsAt} of listWindows(data)) {
            const levelName = this._level(percent);
            const row = new St.BoxLayout({style_class: 'claude-usage-row'});
            row.add_child(new St.Label({text: windowLabel(key, _), x_expand: true}));
            row.add_child(new St.Label({
                text: `${percent}%`,
                style_class: `claude-usage-percent claude-usage-${levelName}`,
            }));
            this._details.add_child(row);

            const bar = new UsageBar(MENU_BAR_WIDTH, 'claude-usage-menu-bar');
            bar.update(percent, levelName);
            this._details.add_child(bar);

            const reset = this._resetText(resetsAt);
            if (reset)
                this._addLine(reset, 'claude-usage-dim');
        }

        const extra = data?.extra_usage;
        if (extra?.is_enabled) {
            this._addLine(typeof extra.utilization === 'number'
                ? _('Extra usage enabled: %s used').format(`${Math.round(extra.utilization)}%`)
                : _('Extra usage enabled'), 'claude-usage-dim');
        }
        if (error) {
            this._addLine(error, 'claude-usage-error');
            if (data)
                this._addLine(_('Showing the last successful data.'), 'claude-usage-dim');
        }
        if (fetchedAt) {
            this._addLine(_('Updated: %s').format(
                GLib.DateTime.new_from_unix_local(Math.floor(fetchedAt / 1000)).format('%H:%M')),
            'claude-usage-dim');
        }
    }

    _addLine(text, styleClass) {
        const label = new St.Label({text, style_class: styleClass});
        label.clutter_text.line_wrap = true;
        // St's CSS has no opacity property
        if (styleClass === 'claude-usage-dim')
            label.opacity = 180;
        this._details.add_child(label);
    }

    _resetText(iso) {
        const _ = this._;
        const left = timeUntil(iso, Date.now());
        if (!left)
            return '';
        const date = GLib.DateTime.new_from_unix_local(Math.floor(new Date(iso).getTime() / 1000))
            // Translators: date format of the reset time, see g_date_time_format()
            .format(_('%a, %b %-d, %H:%M'));
        if (left.past)
            return _('Resets soon · %s').format(date);

        let duration;
        if (left.days > 0) {
            // Translators: duration in days and hours
            duration = _('%dd %dh').format(left.days, left.hours);
        } else if (left.hours > 0) {
            // Translators: duration in hours and minutes
            duration = _('%dh %dm').format(left.hours, left.minutes);
        } else {
            // Translators: duration in minutes
            duration = _('%dm').format(left.minutes);
        }
        // Translators: the first %s is a duration, the second one is a date
        return _('Resets in %s · %s').format(duration, date);
    }
});

export default class ClaudeUsageExtension extends Extension {
    enable() {
        this._indicator = new Indicator(this);
        Main.panel.addToStatusArea(this.uuid, this._indicator);
    }

    disable() {
        this._indicator?.destroy();
        this._indicator = null;
    }
}
