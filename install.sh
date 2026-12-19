#!/usr/bin/env bash
# Installs or updates the extension for the current user (~/.local/share/gnome-shell/extensions)
set -euo pipefail
cd "$(dirname "$0")"

UUID="claude-usage@procoder.hu"
BUILD="$(mktemp -d)"
trap 'rm -rf "$BUILD"' EXIT

gnome-extensions pack --force --out-dir="$BUILD" \
    --extra-source=usageClient.js --extra-source=usageModel.js \
    --extra-source=icons --extra-source=locale "$UUID"
gnome-extensions install --force "$BUILD/$UUID.shell-extension.zip"

echo "Installed. Log out and back in, then enable it:"
echo "  gnome-extensions enable $UUID"
