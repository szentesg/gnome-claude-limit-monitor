// Pure helpers that turn the response into display data; no Shell imports here.
const ORDER = ['five_hour', 'seven_day', 'seven_day_opus', 'seven_day_sonnet'];

function rank(key) {
    const i = ORDER.indexOf(key);
    return i < 0 ? ORDER.length : i;
}

export function windowLabel(key, _) {
    switch (key) {
    case 'five_hour': return _('5-hour session');
    case 'seven_day': return _('Weekly – all models');
    case 'seven_day_opus': return _('Weekly – Opus');
    case 'seven_day_sonnet': return _('Weekly – Sonnet');
    case 'seven_day_oauth_apps': return _('Weekly – OAuth apps');
    case 'seven_day_cowork': return _('Weekly – Cowork');
    default: return key;
    }
}

// Every {utilization, resets_at} shaped window of the response, known ones first
export function listWindows(data) {
    return Object.entries(data ?? {})
        .filter(([key, value]) => key !== 'extra_usage' && typeof value?.utilization === 'number')
        .map(([key, value]) => ({key, percent: Math.round(value.utilization), resetsAt: value.resets_at}))
        .sort((a, b) => rank(a.key) - rank(b.key) || a.key.localeCompare(b.key));
}

// -1 when the window is missing
export function percentOf(data, key) {
    const value = data?.[key]?.utilization;
    return typeof value === 'number' ? Math.round(value) : -1;
}

export function level(percent, warn, critical) {
    if (percent < 0)
        return 'unknown';
    if (percent >= critical)
        return 'critical';
    return percent >= warn ? 'warning' : 'normal';
}

// {days, hours, minutes} until the given ISO time; null if it is missing or invalid
export function timeUntil(iso, now) {
    const ms = iso ? new Date(iso).getTime() - now : NaN;
    if (Number.isNaN(ms))
        return null;
    const total = Math.max(0, Math.round(ms / 60000));
    return {
        past: ms <= 0,
        days: Math.floor(total / 1440),
        hours: Math.floor(total % 1440 / 60),
        minutes: total % 60,
    };
}
