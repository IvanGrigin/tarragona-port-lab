# Tarragona Port Lab · Mathematical model and evaluation

The SEA dispatcher in [Challenge 2](sea.html) recalculates assignments in the browser. Road and weather examples use the frozen scenario grid. The original source catalogue and extraction notes are in [TARRAGONA.md](TARRAGONA.md). The simulator compares exactly specified scenarios. Operational deployment depends on validated port inputs and approval thresholds.

## 1. Road access under a closure

Let (G=(V,E)) be the directed road graph extracted from OSM. Node coordinates define the endpoints of each elementary arc. Its length is the great-circle distance of that segment. An OSM way can comprise several arcs. For each tested closure of way (w), drop all arcs assigned to (w). Compute the minimum sum of arc lengths among paths connecting the fixed approach points. The empty feasible set produces “No route”.

Dijkstra's method is exact in this finite graph because all arc lengths are nonnegative. At extraction, explicit access restrictions and dimensions known to the model filter arcs. This does not constitute a vehicle authorisation check. Prohibited turning movements, instructions from site operators and changing conditions are outside the graph model. Distance is a proxy for travel cost. Travel time would require link travel times and a separate calibration.

The full sensitivity set contains all 30 distinct ways of the reference route. Thirteen single-way closures disconnect the endpoints in the extract. The illustrative roundabout closure changes distance from 1,488 to 1,600 m. The test verifies all returned arc sequences against the scenario graph and checks that removal never shortens a path. This is a stress test of this recorded graph under simulated closures. It does not estimate the probability of disruption.

## 2. SEA appointment assignment

The live version filters cancelled and uncleared requests, advances the earliest feasible loading period to reflect gate ETA and reserves gate capacity one interval before loading. Each period has capacity equal to the smaller of the two limits. The fixed 20-minute transfer is a demo assumption. After maximising assignments and minimising weighted delay, it minimises the sum of squared slot occupancies. Unit arcs with costs 1, 3, 5, … implement the square. For n trucks, multiplying integer weighted minutes by n² + 1 gives delay precedence over every possible difference in this tie-breaker.

Both queue simulations use only the assigned trucks. The first places each at its earliest eligible gate period, the second at its booked gate period. Each period adds 20 truck-minutes per truck left after admissions, with the same constant gate capacity through clearance. Zero planned queue follows from punctual compliance and reserved capacity. This does not measure port savings or count time moved to pre-departure. The table below describes the original fixtures with nonbinding gate capacity.

Each request (i) has an earliest slot (a_i), latest slot (b_i) and positive priority weight (w_i). Let (x_{it}) be binary and equal one when request (i) is assigned to slot (t). Only arcs with (a_i le t le b_i) are permitted. For each request, its assignments sum to at most one. For each slot, its assignments sum to at most the available capacity (C_t). A request without an admissible assignment goes to manual review.

Optimise lexicographically. First maximise the number assigned. Among those solutions, minimise the sum of (20 w_i(t-a_i)x_{it}), measured in weighted minutes. Flow from source to requests has capacity one, request-to-slot arcs carry the weighted cost in slot units and each slot has an arc of capacity (C_t) to sink. Integral capacities yield an integral flow. Successive shortest augmenting paths in the residual graph find the minimum cost at each flow value. Augmentation stops only once there is no residual path to the sink. Reverse arcs let the solver move an earlier assignment.

| Simulated shift | Exact assignments | First come, first served | Exact weighted delay |
|---|---:|---:|---:|
| 3 places per slot | 16 / 16 | 15 / 16 | 240 |
| Lose 2 places at 09:20 | 15 / 16 | 13 / 16 | 320 |

The delay column refers to the exact solver's own set of served requests. Delay should only be compared directly when the served sets are comparable. The 16 requests and all priorities, deadlines and capacities are simulated. The programme's first objective values every served request equally. Priority affects sequencing and delay costs within that objective. Any SLA about which users must be served belongs in the constraints or the first objective before a pilot.

We independently enumerate all feasible assignments in 70 seeded small instances and compare the objective pair with the optimiser.

### Observed traffic and forecast

The appointment dataset is separate from the public monthly counts. In the 11-month 2026 holdout, median 2025 movements gives MAE 4,006.45. Using the corresponding month in 2025 gives MAE 5,395. Both predictions are fixed before the 2026 test. MAE weights each month equally and remains in truck movements per month. There is no inference of hourly demand or effective slot capacity from these totals. A terminal trial requires matched gate timestamps, booking windows, service durations and available resources.

## 3. Wind alert intervals

Let (v_t) be the maximum reported wind in hour (t), and (	au) the selected demonstration threshold. Let (d_t = operatorname{round}(10(v_t-	au))). Each binary state (z_t) indicates whether the hour belongs to a proposed review period. With (z_0=0), minimise the sum over hours of:

- (3max(0,d_t)) when (z_t=0), to penalise missing threshold excess.
- (max(0,-d_t)) when (z_t=1), to penalise including hours below the threshold.
- (lambda mathbf 1[z_t 
e z_{t-1}]) in both cases, to penalise switching.

Each cost uses the same tenth-km/h scale. The factor 3 and the choices of (lambda) are demonstration assumptions. For each hour and each state, the recurrence adds that state's local loss to the cheaper predecessor cost including the switch penalty. Backtracking from the cheaper final state recovers a globally optimal binary sequence for the complete observed horizon. There is no cost for a hypothetical switch after the final observation.

At (	au=18) km/h, (lambda=0) gives 3 periods covering 8 hours. With (lambda=12) the model gives one period covering 10 hours, including 2 hours below the threshold. This illustrates the trade-off between repeated interruptions and longer review windows. Results are retrospective and use one 24-hour record. They have not been calibrated against verified damage, closures or recovery times. A live policy needs authorised thresholds, missing-data handling and prospective validation.

We enumerate every binary sequence in 50 small cases and verify that the dynamic programme attains the global minimum. Assignment and review buttons in the demo show a human workflow. Status is local to the current replay.

## Sources and design

- Photography and short paths to frequent tasks are reference patterns from [Port of Rotterdam](https://www.portofrotterdam.com/en) and [Port of Antwerp-Bruges](https://www.portofantwerpbruges.com/en).
- The action panel with direct controls follows the task-first pattern of [Maersk](https://www.maersk.com/).
- The photograph is [Vista aèria del Port de Tarragona](https://commons.wikimedia.org/wiki/File:Vista_a%C3%A8ria_del_Port_de_Tarragona.jpg), Autoritat Portuària de Tarragona, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The original JPEG is bundled. The page crops it for the viewport and overlays shading.

## Reproduce

```sh
python3 -m unittest -v
python3 decisions.py
```

Open `demo/tarragona.html` directly from disk. The previous Tarragona interface is available as `demo/tarragona-classic.html`.
