#!/usr/bin/env bash
# Extracts strings, updates po/*.po and compiles them into the extension. Needs gettext.
set -euo pipefail
cd "$(dirname "$0")/.."

UUID="claude-usage@procoder.hu"
POT="po/$UUID.pot"

xgettext --from-code=UTF-8 --package-name=claude-usage-gnome --add-location=file \
    --add-comments=Translators -L JavaScript -k_ -o "$POT" "$UUID"/*.js
sed -i 's/charset=CHARSET/charset=UTF-8/' "$POT"

for po in po/*.po; do
    lang="$(basename "$po" .po)"
    out="$UUID/locale/$lang/LC_MESSAGES"
    msgmerge --quiet --update --backup=none "$po" "$POT"
    mkdir -p "$out"
    msgfmt --check --statistics -o "$out/$UUID.mo" "$po"
done
