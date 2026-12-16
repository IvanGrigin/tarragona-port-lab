# Deployment

Static browser site: [GitHub Pages](https://ivangrigin.github.io/tarragona-port-lab/). The standalone interface is `docs/index.html`. The branch uses GitHub Pages from `main:/docs`.

VPS site and authenticated bridge: [Port Lab](https://148-135-209-108.sslip.io:34171/port-lab/). Nginx strips the `/port-lab/` prefix. The Go service listens on the Docker bridge address only. The existing public HTTPS listener proxies the dedicated path. The unit is `tarragona-port-lab.service`. Release directories and the atomic `current` symlink live under `/opt/tarragona-port-lab`. The public site has no secrets.

## Dedicated Telegram bot

The same process can long-poll the Telegram Bot API. Use a dedicated bot and a single private administrator. Avoid configuring an already-polled bot token in two processes. On the VPS, configure `TELEGRAM_BOT_TOKEN` and `TELEGRAM_ADMIN_ID` in the protected `/etc/tarragona-port-lab/port-lab.env`, then restart the service. Secrets never belong in the repository or public Pages site.

On the VPS site's Telegram panel, enter the separate `PORTLAB_KEY` to link an operator browser. The browser sends the shift snapshot and events every four seconds and acknowledges received commands on the next sync. It stores the key in memory for the active page. Only the authorised bot user can use commands.

| Command | Action |
|---|---|
| `/status`, `/log` | Read the last linked shift snapshot and recent events |
| `/priority TG-001 90` | Schedule a priority change |
| `/route TG-001 navarra` | Dispatch the truck to a different simulated yard |
| `/hold TG-001`, `/resume TG-001`, `/reroute TG-001` | Send delayed driving instructions |
| `/note TG-001 Check loading slot` | Send a driver note |

Telegram confirmation means queued on the server. The browser journal distinguishes delivery to the simulated truck and acknowledgement. The server buffers at most 70 pending commands in memory. Server restart clears that buffer. There is one shared operator shift per service. Use one linked browser at a time.

## State, memory and rollback

The authenticated rotation log is stored under the unit's systemd state directory. It holds a current and previous approximately 8 MiB file and excludes configuration secrets. The browser can also export the complete current shift as JSON. The service currently uses a 48 MiB hard memory limit. Operational memory depends on load. The static GitHub site does not use this VPS.

For a service rollback, repoint `/opt/tarragona-port-lab/current` at a verified earlier release and restart its unit. To withdraw the site, undo only the `tarragona-port-lab.inc` reference in the TLS virtual host after checking the saved comparison, validate with `nginx -t`, and reload. The shared web root and existing applications remain in place.
