# Tarragona Port Lab · Operations simulator

Open `docs/index.html` in Chrome or Safari. The map, data, engine and interaction work offline. Start the clock or advance in one-minute steps. Select a truck on the map or in the fleet menu. Inspect the cargo and position, then send a priority change, alternative destination, hold, resume, reroute, cancellation or a note. Apply the order, then wait for driver acknowledgement. The simulated radio takes the chosen one-way delay plus a fixed five-second readback. A moving truck completes the current link before stopping or changing its route. At overview zoom glyphs are enlarged for picking. Closely grouped trucks share a marker, and each remains available in the fleet selector.

## Sources and units

- The image is the public 2025 orthophoto from [ICGC](https://www.icgc.cat/es/Geoinformacion-i-mapas/Datos-y-productos/Imagen/Ortofoto-Territorial), CC BY 4.0, queried in ETRS89 / UTM zone 31N (EPSG:25831). The exact WMS request is in `data/simulator/orthophoto-url.txt`. A rectangle outside the image's survey coverage is masked in the viewer.
- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Combined extracts cover port roads and the Francolí and A-27 approaches. The build projects coordinates onto the same UTM grid and computes link lengths in metres. Traffic, distances, delays and service times use metres and seconds. Nodes and links are simplified as a centreline. The renderer does not invent connecting links.
- Terminal names, cargo classes and the accreditation centre (D) follow the official plan of concessions and terminals (Port Tarragona, May 2025): Moll de Castella and Moll d’Aragó i Navarra for agri-food, the border inspection post (PIF) for inspections. D is placed approximately (±150 m). Seven cargo classes with their body type, service time and allowed terminals are listed in COAL-SHIFT.md.
- Checkpoint label locations come from the [Port's official access map](https://www.porttarragona.cat/ca/port/situacio-accessos). Goods trucks enter through **Eix Transversal**. Moll de Reus and Moll de Llevant are shown for orientation only. The simulated control stops are on the inland OSM lift-gate nodes. Port-side yards, permitted vehicle path within private areas, cargo, loading and crane capacity are model assumptions. The PIF area is an official map location, with its simulator stop snapped to a connected road.
- The model applies known OSM access, size tags, one-way links and supported via-node turns. Conditional restrictions, multisegment turn relations and the operational port clearance process are outside the demonstrated rule set.

## Run a shift

The reproducible 08:00–10:00 case starts with 100 synthetic shipments and a salted deterministic arrival pattern. The scenario includes a delayed vessel, a weather forecast announced 20 minutes ahead, timed closure, 10 additional requests, a wind and gust restriction, a crane outage, a priority truck and recovery. Each resource shows its own alert level (green, yellow, orange, red, recovery) and the forecast level for the next 30 minutes, 1 hour and 3 hours. You can apply additional events manually. The engine is discrete in one-second simulated time. It models queueing and admission at the gate, documentation and weighing, variable-duration yard operations and exit. It retains remaining service time on loss of capacity. The resource display uses available parallel service positions and a rolling estimate based on a snapshot of the queue.

At each route calculation the engine searches directed links with a binary heap. Link costs include travel time. The coordinated policy accounts for locally measured occupancy and estimated reopening time. Link capacities, following clearance and reservations on modelled single-lane links restrict movement. The routing optimisation is a shortest-path calculation on the current snapshot, not an optimal joint circulation guarantee. Congestion weights, vehicle attributes and wind cutoffs are simulation assumptions.

The policies use the same arrivals and scripted events. Order of arrival uses FIFO service, local priority changes each queue independently, and coordination adds waiting age, time-to-deadline, congestion-aware paths and workload-based reassignment. The report measures throughput, queue length, distance, waiting and resource downtime. For an unfinished user turn, its column covers the elapsed time shown on screen. Comparing it with a full simulation requires finishing the turn. The policies can trade extra driving for shorter queues. The report does not imply a Pareto improvement.

Terminal alternatives for the selected truck show the road-graph arrival and completion, a 400-sample Monte Carlo of travel, waiting and service time (mean, P95, probability of missing the due time) and an estimate of diesel and CO₂. The dispatcher sets the maximum late risk, and the panel marks the cheapest option within it. The noise levels and fuel coefficients are stated assumptions. Incident impact replays the frozen shift once per incident without that incident, to the same cutoff, and reports the difference in completions, waiting, lateness, lost resource hours and cost.

The journal records road events, resource changes and radio send, receive and acknowledge times. Download the JSON before resetting a scenario to keep a local copy. On the Go instance an authorised browser can sync events to bounded rotating JSONL storage, and the server sends outbound Telegram alerts for closures, wind, crane faults and vessel delays to the operator's private chat. Telegram never sends commands into the simulation. A static GitHub Pages session never sends simulation data to the VPS automatically.

## Verification

```sh
node --test test_sim_engine.cjs

(cd server && go test ./...)
```

Rebuild map data with Python and `pyproj` via `python3 build_sim_map.py`. The offline package contains the generated map and georeferenced ICGC image.

[Published simulator](https://ivangrigin.github.io/tarragona-port-lab/) · [VPS and outbound Telegram alerts](DEPLOYMENT.md)

[Scale, map, languages and alert-only Telegram](SCALE.md) · [Proofs in the public simulator](https://ivangrigin.github.io/tarragona-port-lab/models.html)

## Run the backend yourself

The Go service in `server/` serves the site from `docs/` and all APIs: team comments, carrier, dispatcher and gate accounts (`/api/cab/*`), the approach ETA and the API sandbox. State is kept in JSON files in one data folder, so no separate database is needed.

**With Docker** (any machine with Docker or Colima):

```sh
cp .env.example .env          # demo codes for your own machine only
docker compose up --build     # http://localhost:8093
```

Data survive restarts in the `portlab-data` volume; `docker compose down -v` removes them.

**Without Docker** (Go 1.23+):

```sh
cp .env.example .env
set -a; . ./.env; set +a
cd server && PORTLAB_LISTEN=127.0.0.1:8093 PORTLAB_SITE=../docs PORTLAB_CABINET=/tmp/portlab-cabinet.json PORTLAB_COMMENTS=/tmp/portlab-comments.json go run .
```

Sign in on `carrier.html`, `dispatcher.html` or `gate.html` with the codes from `.env` (`ebre-local-demo-2026-x`, `dispatch-local-demo-2026`, `gate-local-demo-2026-xx`). A synthetic demo day is created on first start; the dispatcher can reset it.

**Tests:**

```sh
(cd server && go test ./...)
node --test test_*.cjs
```

| Setting | Purpose |
|---|---|
| `PORTLAB_KEY` | dispatcher key for journal sync and comment replies (32+ characters) |
| `PORTLAB_TEAM_CODE` | code for the comments widget |
| `PORTLAB_DISPATCH_CODE`, `PORTLAB_GATE_CODE`, `PORTLAB_CARRIER_CODES` | account codes; carriers as `id:code,id:code` |
| `PORTLAB_CABINET`, `PORTLAB_COMMENTS`, `PORTLAB_JOURNAL` | data files |
| `PORTLAB_ORIGIN` | the only other origin allowed to call the APIs (GitHub Pages); empty for local use |
| `GOOGLE_ROUTES_KEY` | optional live traffic for the approach page |
| `PORTLAB_ALERTS`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ALERT_CHAT_ID` | optional outbound Telegram alerts |
