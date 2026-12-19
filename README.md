# Claude Usage – GNOME Shell extension

**English** | [Magyar](#magyar)

Shows how much of your Claude subscription's **5-hour** and **weekly** limits you have used,
right in the top bar (`5h 42% · wk 18%`), with small colour-coded bars. Click it for every limit
window, including the weekly Opus/Sonnet limits if your account has them, and when each one resets.

![The top bar indicator with its menu open, showing sample data](docs/screenshot-en.png)

The interface is available in English and Hungarian, following your system language.

This is an unofficial community project, not affiliated with or endorsed by Anthropic.
Using KDE Plasma? See [kde-claude-limit-monitor](https://github.com/szentesg/kde-claude-limit-monitor).

> **Before you use it:** this project reads the login token of your Claude subscription from Claude
> Code. Anthropic's [terms on credential use](https://code.claude.com/docs/en/legal-and-compliance)
> say subscription logins are meant for Claude Code and Anthropic's own apps, and restrict their use
> by third-party developers. They do not mention local, read-only tools like this one, so it is
> unclear whether it is allowed, and Anthropic may enforce its terms without notice. Use it at your
> own risk.

## Requirements

- GNOME Shell 45 or newer
- Claude Code, logged in with a **subscription account** (`claude` → `/login`), so that
  `~/.claude/.credentials.json` exists. API key logins do not work.

## Installation

```sh
git clone https://github.com/szentesg/gnome-claude-limit-monitor.git
cd gnome-claude-limit-monitor
./install.sh
```

Log out and back in, then enable the extension:

```sh
gnome-extensions enable claude-usage@procoder.hu
```

**Updating:** run `git pull` and `./install.sh` again, then log out and back in.

**Uninstalling:** `gnome-extensions uninstall claude-usage@procoder.hu`

## Usage

- **Left click**: detailed view, refresh, the usage page on claude.ai, settings
- **Middle click**: refresh now

| Setting | Default |
| --- | --- |
| Refresh interval | 5 minutes |
| Show the weekly limit | on |
| Mini bars below the numbers | on |
| Yellow from | 75% |
| Red from | 90% |

## How it works

The extension reads Claude Code's OAuth access token and queries
`https://api.anthropic.com/api/oauth/usage`, the same endpoint Claude Code's `/usage` command
uses. The last successful response is saved to `~/.cache/claude-usage-gnome/usage.json`; if a
request fails, that data is shown dimmed.

- The token is **only read**: it is never refreshed, written back or saved in the cache.
- The token is sent only to the Anthropic endpoint above.
- The extension collects no telemetry.

## Troubleshooting

- **The token has expired** (after a few hours without using Claude Code): start `claude` once and
  it will renew the token.
- **HTTP 429**: requests are too frequent, so increase the refresh interval.
- **Anything else**: check the log with `journalctl --user -b | grep -i claude`.

The endpoint is internal and undocumented. If Anthropic changes it, the extension may show an error
until it is updated.

## Contributing

Bug reports and pull requests are welcome. To add a language, copy `po/hu.po` to
`po/<language>.po`, translate it, run `./po/build.sh` (needs `gettext`) and commit the generated
`.mo` file too.

## License

[MIT](LICENSE)

---

# Magyar

[English](#claude-usage--gnome-shell-extension) | **Magyar**

A felső sávban kiírja a Claude előfizetés **5 órás** és **heti** limitjének kihasználtságát
(`5ó 42% · hét 18%`), színes mini sávval. Kattintásra megnyílik az összes limit (Opus/Sonnet heti
limit is, ha a fiókodnál van), a visszaállás idejével.

![A felső sáv kijelzője megnyitott menüvel, mintaadatokkal](docs/screenshot-hu.png)

A felület angol és magyar nyelvű, a rendszer nyelvét követi.

Nem hivatalos, közösségi projekt, nem áll kapcsolatban az Anthropickal.
KDE Plasmát használsz? Nézd meg ezt: [kde-claude-limit-monitor](https://github.com/szentesg/kde-claude-limit-monitor).

> **Használat előtt:** ez a projekt a Claude-előfizetésed belépési tokenjét olvassa ki a Claude
> Code-ból. Az Anthropic [erre vonatkozó szabályai](https://code.claude.com/docs/en/legal-and-compliance)
> szerint az előfizetéses belépés a Claude Code-hoz és az Anthropic saját alkalmazásaihoz való, és
> korlátozzák, hogy külső fejlesztők használják. Az ilyen helyi, csak olvasó eszközöket nem említik,
> ezért nem egyértelmű, hogy szabad-e, és az Anthropic előzetes értesítés nélkül is felléphet.
> Csak saját felelősségre használd.

## Előfeltételek

- GNOME Shell 45 vagy újabb
- Claude Code, **előfizetéses fiókkal** belépve (`claude` → `/login`), hogy legyen
  `~/.claude/.credentials.json`. API-kulcsos belépéssel nem működik.

## Telepítés

```sh
git clone https://github.com/szentesg/gnome-claude-limit-monitor.git
cd gnome-claude-limit-monitor
./install.sh
```

Jelentkezz ki és be, majd kapcsold be a bővítményt:

```sh
gnome-extensions enable claude-usage@procoder.hu
```

**Frissítés:** `git pull`, majd újra `./install.sh`, végül ki- és bejelentkezés.

**Eltávolítás:** `gnome-extensions uninstall claude-usage@procoder.hu`

## Használat

- **Bal klikk**: részletes nézet, frissítés, a claude.ai használati oldala, beállítások
- **Középső klikk**: azonnali frissítés

| Beállítás | Alapérték |
| --- | --- |
| Frissítési időköz | 5 perc |
| Heti limit a felső sávban | be |
| Mini sávok a számok alatt | be |
| Sárga ettől | 75% |
| Piros ettől | 90% |

## Hogyan működik

A bővítmény beolvassa a Claude Code OAuth access tokenjét, és lekéri a
`https://api.anthropic.com/api/oauth/usage` végpontot (ugyanezt használja a Claude Code `/usage`
parancsa). Az utolsó sikeres választ a `~/.cache/claude-usage-gnome/usage.json`-ba menti, hiba
esetén azt mutatja halványítva.

- A tokent **csak olvassa**: nem frissíti, nem írja vissza, és a cache-be sem menti.
- A tokent csak a fenti Anthropic-végpontnak küldi el.
- A bővítmény nem gyűjt telemetriát.

## Hibaelhárítás

- **Lejárt a token** (néhány óra használaton kívül): indítsd el egyszer a `claude`-ot, az megújítja.
- **HTTP 429**: túl sűrű a lekérdezés, növeld a frissítési időközt.
- **Bármi más**: nézd meg a naplót: `journalctl --user -b | grep -i claude`.

A végpont belső és nem dokumentált. Ha az Anthropic megváltoztatja, a bővítmény hibát jelezhet,
amíg nem frissül.

## Közreműködés

Hibajelentést és pull requestet szívesen fogadok. Új nyelvhez másold a `po/hu.po` fájlt
`po/<nyelv>.po` néven, fordítsd le, futtasd a `./po/build.sh`-t (`gettext` kell hozzá), és a
létrejött `.mo` fájlt is commitold.

## Licenc

[MIT](LICENSE)
