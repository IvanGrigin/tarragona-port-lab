#!/bin/sh
# Stores the Google Routes API key in the protected env file on the VPS and restarts the service.
# The key is read without echo and sent over ssh stdin, so it never appears in argv, history or Git.
set -eu
printf 'Google Routes API key (hidden): '
stty -echo; trap 'stty echo' EXIT INT
read -r key
stty echo; printf '\n'
[ -n "$key" ] || { echo "Empty key, nothing changed." >&2; exit 1; }
printf '%s\n' "$key" | ssh igrigin-tg-vps 'read -r k; f=/etc/tarragona-port-lab/port-lab.env; t=$(mktemp); { sudo grep -v "^GOOGLE_ROUTES_KEY=" "$f"; printf "GOOGLE_ROUTES_KEY=%s\n" "$k"; } > "$t" && sudo install -m 600 -o root -g root "$t" "$f"; rm -f "$t"; sudo systemctl restart tarragona-port-lab'
echo "Saved. Live traffic is on."
