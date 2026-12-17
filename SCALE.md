# Scale, map and dispatch update

The public site and the Go-served site default to English. Spanish and Russian are available on the simulator and proof pages. The language setting stays on the current browser. Driver notes entered by an operator retain their original wording.

The 10,000-vehicle profile starts with 2,787 trucks assigned to physical road slots and the rest in queues outside the port approaches. They are all active simulation records. A queue admits trucks gradually so the model does not superimpose 10,000 sprites on the checkpoint. Loads include automatic scenario additions after the initial release. High-level clusters represent physical trucks in nearby screen cells, and staging pins show deferred demand. The search supports identifiers beyond the first 100 options.

Drag and scroll the map, or pinch with two fingers. Focus Truck centres the selected vehicle and shows its direction of travel. Street Detail zooms to lane scale, switches to vectors and draws the truck in metres. Below lane scale, the site also requests the 25 cm ICGC territorial orthophoto for the current viewport when connected. The projection is identical for the image and the graph. The photo cannot resolve detail finer than the source. Lane widths without an exact public width are approximated as 3.25 m per lane.

Click a moving truck or find it by ID. The route, cargo, operational status and conversation are tied to the selection. Free-text notes and structured orders accrue a simulated uplink delay and a simulated driver acknowledgement. This is a closed training simulation.

## Complexity

- Vehicle and most dispatch lookups are map-indexed. Timed messages use a binary heap with submission order as a tie-breaker.
- Link occupancy and immediate leader use indexed state. Port queues use indexed removals and stable cached ordering. One step costs O(N log N) in the worst case for the fleet and queue work at a fixed road network, separately from route-tree rebuilds.
- Fixed-snapshot routes share a reverse Dijkstra tree by goal, truck class and access state. Route reconstruction follows the shared successor tree. The small timed-closure model uses a FIFO earliest-arrival search.
- Viewport culling uses metric grid cells. Zoomed-out truck symbols use screen-space clusters. Idle frames are not redrawn until state or view changes.
- In the 10,000-vehicle profile the shared reverse trees treat a closed road as impassable until it reopens. Only the timed search of the normal profile weighs waiting for a reopening against a detour.
- Exact proofs, state-space assumptions, and the distinction between the route and resource policies are available in the website's Models page.

## Telegram

The VPS bridge is outbound alert-only. It does not poll Telegram for commands or relay Telegram messages into the simulation. Outbound alerts are enabled on the VPS deployment, see DEPLOYMENT.md. The local token and original avatar are outside the public release.

## Reproduce

```sh
node --test test_sim_engine.cjs
(cd server && go test ./...)
```

Use `node --expose-gc bench_sim.cjs` to print the 1,000 / 5,000 / 10,000-vehicle timing runs. This measures the simulation core on the device running the command, independently of rendering and network requests.
