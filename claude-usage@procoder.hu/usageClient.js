// Fetches the subscription limits with Claude Code's OAuth token.
// The token is only read, never refreshed or written back: Claude Code renews it itself.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Soup from 'gi://Soup?version=3.0';

const USAGE_URL = 'https://api.anthropic.com/api/oauth/usage';
const TIMEOUT_SECONDS = 15;

Gio._promisify(Gio.File.prototype, 'load_contents_async', 'load_contents_finish');
Gio._promisify(Gio.File.prototype, 'replace_contents_bytes_async', 'replace_contents_finish');
Gio._promisify(Soup.Session.prototype, 'send_and_read_async', 'send_and_read_finish');

// An error whose message is meant to be shown to the user
class UsageError extends Error {}

function isObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function readJson(file, cancellable) {
    const [bytes] = await file.load_contents_async(cancellable);
    return JSON.parse(new TextDecoder().decode(bytes));
}

export class UsageClient {
    constructor(gettext) {
        this._ = gettext;
        this._session = new Soup.Session({
            timeout: TIMEOUT_SECONDS,
            user_agent: 'claude-usage-gnome/1.0',
        });
        this._cancellable = new Gio.Cancellable();

        const configDir = GLib.getenv('CLAUDE_CONFIG_DIR') ||
            GLib.build_filenamev([GLib.get_home_dir(), '.claude']);
        this._credentials = Gio.File.new_for_path(
            GLib.build_filenamev([configDir, '.credentials.json']));
        this._cacheDir = GLib.build_filenamev([GLib.get_user_cache_dir(), 'claude-usage-gnome']);
        this._cache = Gio.File.new_for_path(GLib.build_filenamev([this._cacheDir, 'usage.json']));
    }

    destroy() {
        this._cancellable.cancel();
        this._session.abort();
        this._session = null;
    }

    // Resolves to {data, error, fetchedAt}; on error, data is the last successful
    // response, if there is one. Resolves to null once the client is destroyed.
    async fetch() {
        const cancellable = this._cancellable;
        try {
            const data = await this._request(await this._readToken(cancellable), cancellable);
            const fetchedAt = Date.now();
            await this._saveCache({data, fetchedAt}, cancellable);
            return cancellable.is_cancelled() ? null : {data, error: '', fetchedAt};
        } catch (e) {
            if (cancellable.is_cancelled())
                return null;
            const error = e instanceof UsageError
                ? e.message
                : this._('Network error: %s').format(e.message);
            const cached = await this._loadCache(cancellable);
            return cancellable.is_cancelled() ? null : {...cached, error};
        }
    }

    async _readToken(cancellable) {
        const _ = this._;
        let credentials;
        try {
            credentials = await readJson(this._credentials, cancellable);
        } catch (e) {
            if (e instanceof GLib.Error && e.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.NOT_FOUND)) {
                throw new UsageError(_('%s not found – log in to Claude Code (claude → /login).')
                    .format(this._credentials.get_path()));
            }
            // A JSON parse error can quote the file, so its message is not shown
            throw new UsageError(_('Cannot read the credentials file: %s')
                .format(e instanceof GLib.Error ? e.message : _('invalid JSON')));
        }
        const token = credentials?.claudeAiOauth?.accessToken;
        if (typeof token !== 'string' || !token) {
            throw new UsageError(
                _('No claude.ai OAuth token – log in to Claude Code with a subscription account, not an API key.'));
        }
        return token;
    }

    async _request(token, cancellable) {
        const _ = this._;
        const message = Soup.Message.new('GET', GLib.getenv('CLAUDE_USAGE_URL') || USAGE_URL);
        // Never forward the token to another address
        message.add_flags(Soup.MessageFlags.NO_REDIRECT);
        const headers = message.get_request_headers();
        headers.append('Authorization', `Bearer ${token}`);
        headers.append('anthropic-beta', 'oauth-2025-04-20');
        headers.append('Accept', 'application/json');

        const bytes = await this._session.send_and_read_async(
            message, GLib.PRIORITY_DEFAULT, cancellable);
        const status = message.get_status();
        if (status === 401)
            throw new UsageError(_('The token has expired or is invalid – start claude once to renew it.'));
        if (status === 429)
            throw new UsageError(_('Too many requests (HTTP 429) – increase the refresh interval.'));
        if (status !== 200)
            throw new UsageError(_('The request failed with HTTP %s.').format(String(status)));

        let data;
        try {
            data = JSON.parse(new TextDecoder().decode(bytes.get_data()));
        } catch {
            throw new UsageError(_('The server response is not JSON.'));
        }
        if (!isObject(data))
            throw new UsageError(_('Unexpected response format.'));
        return data;
    }

    async _loadCache(cancellable) {
        try {
            const {data, fetchedAt} = await readJson(this._cache, cancellable);
            if (isObject(data) && typeof fetchedAt === 'number')
                return {data, fetchedAt};
        } catch {
            // No usable cache yet
        }
        return {data: null, fetchedAt: null};
    }

    async _saveCache(entry, cancellable) {
        try {
            GLib.mkdir_with_parents(this._cacheDir, 0o700);
            await this._cache.replace_contents_bytes_async(
                new GLib.Bytes(new TextEncoder().encode(JSON.stringify(entry))),
                null, false, Gio.FileCreateFlags.PRIVATE, cancellable);
        } catch (e) {
            if (!cancellable.is_cancelled())
                console.warn(`Claude Usage: cannot save the cache: ${e.message}`);
        }
    }
}
