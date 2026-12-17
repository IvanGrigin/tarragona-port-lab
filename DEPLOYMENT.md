# Deployment

Static browser site: [GitHub Pages](https://ivangrigin.github.io/tarragona-port-lab/). The standalone interface is `docs/index.html`. Pages publishes `main:/docs`.

VPS site: [Port Lab](https://148-135-209-108.sslip.io:34171/port-lab/). Nginx strips the `/port-lab/` prefix. The Go service only listens on the Docker bridge address. The service unit is `tarragona-port-lab.service`. Release directories and the atomic `current` symlink live under `/opt/tarragona-port-lab`.

## Outbound Telegram alerts

Outbound alerts are enabled on the VPS deployment (`GET /api/capabilities` returns `{"alerts":true}`). Alerts require an explicit `PORTLAB_ALERTS=enabled` plus a dedicated `TELEGRAM_BOT_TOKEN` and `TELEGRAM_ALERT_CHAT_ID`, configured in the protected `/etc/tarragona-port-lab/port-lab.env`, enables outbound notifications. Keep credentials outside Git. The service sends alerts for simulated closures, wind above the demonstration threshold, crane outage and vessel delay. It never polls for updates or accepts incoming commands.

An authorised operator may link the VPS page with `PORTLAB_KEY` in the alerts panel. The page syncs a bounded batch of events. The server verifies the key and deduplicates event IDs within a shift session. A bounded background queue delivers messages tagged as simulations. This is a training simulator and alert delivery is best effort. A GIF, photograph or icon is not uploaded by the service.

## State and memory

The authenticated rotation log is stored under the unit's systemd state directory. It holds a current and previous approximately 8 MiB file. The browser can export the complete current shift as JSON. The service is limited to 48 MiB and does not execute the simulation. The static GitHub site does not use this VPS.

For a service rollback, repoint `/opt/tarragona-port-lab/current` at a verified earlier release and restart its unit. To withdraw the site, undo the Port Lab include in the TLS virtual host after checking the saved comparison, validate with `nginx -t`, and reload. The shared web root and existing applications remain in place.
