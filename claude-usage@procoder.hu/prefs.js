import Adw from 'gi://Adw';
import Gio from 'gi://Gio';

import {ExtensionPreferences, gettext as _} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class ClaudeUsagePreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const page = new Adw.PreferencesPage();

        const general = new Adw.PreferencesGroup();
        general.add(this._spinRow(settings, 'refresh-minutes', _('Refresh interval (minutes)'), 120));
        page.add(general);

        const panel = new Adw.PreferencesGroup({title: _('Top bar')});
        panel.add(this._switchRow(settings, 'show-weekly', _('Show the weekly limit')));
        panel.add(this._switchRow(settings, 'show-bars', _('Mini bars below the numbers')));
        page.add(panel);

        const colors = new Adw.PreferencesGroup({title: _('Colors')});
        colors.add(this._spinRow(settings, 'warn-threshold', _('Yellow from (%)'), 100));
        colors.add(this._spinRow(settings, 'critical-threshold', _('Red from (%)'), 100));
        page.add(colors);

        window.add(page);
    }

    _spinRow(settings, key, title, max) {
        const row = Adw.SpinRow.new_with_range(1, max, 1);
        row.title = title;
        settings.bind(key, row, 'value', Gio.SettingsBindFlags.DEFAULT);
        return row;
    }

    _switchRow(settings, key, title) {
        const row = new Adw.SwitchRow({title});
        settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
        return row;
    }
}
