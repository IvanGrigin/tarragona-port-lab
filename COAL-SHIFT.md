# Tarragona coal terminal demonstration

## Official requirements and entry points

The Smart Port Logistics 2026 challenge definition says teams receive a challenge by draw and may focus on selected problems within it. In this application each challenge has an independent entry point plus a common coal scenario.

| Brief sections | Demonstration | Limits |
|---|---|---|
| pp. 3–4 · sustainable mobility | Live road closure, road-graph arrival and completion estimates, per-truck counterfactual distance | No official routing instruction, certification or turn authorisation |
| pp. 5–6 · logistics | Independent SEA slot model, coal unloading and resource assignment, cross-device work orders | Cargo and operational capacities are hypothetical unless noted. No live SEA or accreditation integration |
| pp. 7–8 · climate resilience | Historical wind replay, incident handling, synthetic dust and recovery planning | Relative index. No PM calibration, SAC or ROSMIMAN connection |

The formal reference is *Definició dels reptes del Port de Tarragona*, 17–18 December 2026. Tarragona Port Authority describes a coal terminal at Moll de Catalunya and publishes its own bulk handling guide. The demonstration uses a separately bounded storage slice and scenario rates rather than treating the entire facility as available.

## Model

- Five-minute discrete steps. Vessel → hopper → conveyor or truck → loader buffer → allocated storage → outbound flow. Cargo in transit is explicitly included. Hopper, loader buffer and storage have upper bounds.
- Weather is a sequence of observations and announced forecasts. The planner clones the current operational state and only adds weather points already known. Faults and manual interventions that have not occurred are hidden from the forecast.
- Relative dust model uses a receding score, wind, humidity, rain, a cargo coefficient and water use. No conversion to ambient PM concentration is attempted. For a dry coefficient (a), the current allowable mass is ((D_{max}-0.60D)/a). Wet operation uses coefficient (0.48a) and must have at least 14 L per tonne. New crane loading is limited by the minimum of the corresponding bound, hopper space, remaining cargo and effective crane capacity. Under the assumed equations, this makes the next index at most the selected threshold. It is not a legal compliance assessment.
- Each water tanker has a finite initial volume. A shared pump and fixed reserve constrain refills. Each mobile unit has a simulated fuel balance. A shared fuel bay prevents simultaneous refuelling. Fuel costs are charged to consumption once.
- Three shifts have 12 nominal staff each. A bipartite augmenting-path match allocates qualified workers to simulated roles. At each step, the selected assignment is maximum cardinality for the current jobs and eligible staff. Fatigue, mandatory model rest, simulated absence and handover change eligibility or capacity. This is not a certified workforce roster. Haulage trucks represent contractors outside the 36 workers.
- The planner enumerates reactive operations, early refills and a reserve worker combination. A feasible candidate is ranked by nominal cost within this finite set. This does not optimise all choices over the entire shift. A confirmed recommendation is held for up to 120 simulated minutes before automatic re-evaluation.
- The road simulator uses separate event tapes for outside conditions and manual decisions. Strategy comparison freezes a common time, computes each report at that cutoff, and then models clearance of released work for up to four additional hours with no new arrivals or new incidents. Scheduled weather changes and equipment repairs still take effect during clearance. An unfinished drain remains censored. Vehicle distance differences are shown for matching IDs; they combine routing, timing and completion effects. Predicted effects of applied redirects are recorded separately.

## Reproducible demonstration results

Default coal scenario, 30,000 tonnes, same incident sequence, no manual decisions.

| Policy | Total simulated minutes from 06:00 | Delay vs 24h | Cost | Water |
|---|---:|---:|---:|---:|
| Fixed | 2,365 | 925 min | €98,266 | 14.5 m³ |
| Reactive | 1,960 | 520 min | €80,681 | 195.6 m³ |
| Forecast | 1,940 | 500 min | €80,211 | 195.5 m³ |

These are scenario outputs, not field estimates. In particular, the lower water usage in the fixed policy accompanies substantially lower throughput and longer waiting. Pricing is hypothetical. The forecast policy improves the reactive result by 20 minutes in this scenario, and still misses the model deadline.

## Reproduce

```sh
node --test test_sim_engine.cjs test_coal_engine.cjs
(cd server && go test ./...)
```

Open `docs/challenges.html` to choose a challenge. Coal operation incidents and results are exportable as JSON. The shared crew console requires the Go deployment and a dispatcher key. The employee receives a task-scoped private capability link valid until idle expiration or process restart. The server stores up to 128 tasks in memory. Acknowledgements update the assignment shared between devices, not simulated vehicle position or crane capacity.

## Road experiment at a separate dispatch cutoff

**Current results are in «Cargo classes and real terminals (T-0025)» below.** The tables in this section were measured with the earlier mix of five cargo classes, before T-0025, and are kept as history.

Default 111-vehicle dispatch scenario, fixed 10:00 cutoff, no manual orders. The scenario announces a forecast at 08:20 for the 08:40 gusts and the 09:15 easing. Overtime clearance suppresses further arrivals. Costs are hypothetical (€1.10/km, €36 per waiting hour, €64 per late hour weighted by priority, €18 per terminal change).

| Policy | Completed by 10:00 | Mean wait | Total distance | Terminal changes | Cost at cutoff | Backlog cleared |
|---|---:|---:|---:|---:|---:|---|
| FIFO | 53 | 34.24 min | 591.9 km | 0 | €6,874 | 11:53:55 |
| Local priority | 52 | 34.06 min | 592.3 km | 0 | €6,809 | 11:53:55 |
| Coordination before T-0014 (697853e) | 53 | 27.91 min | 794.5 km | 81 | €7,966 | 11:06:15 |
| Coordination T-0014 | 53 | 32.70 min | 601.0 km | 22 | €6,918 | 11:07:42 |
| Coordination T-0015 | 58 | 31.34 min | 602.0 km | 21 | €6,596 | 11:10:26 |

The revised policy reduces driving by 193.5 km and simulated cost by €1,047 versus the previous coordination run (unrounded inputs). Mean waiting increases by 4.79 minutes and the backlog clears 87 seconds later. The urgent delivery still misses its deadline, by 1,048 seconds versus 1,962 previously. FIFO costs €44 less than the revised policy and clears the backlog 46 minutes later.

T-0015 adds three rules. A truck with priority at least 80 is estimated ahead of ordinary queued work, and it is reconsidered as soon as it enters the yard stage. A priority move is accepted when it lowers lateness. Within a priority band, ordinary yard jobs are served by weighted shortest processing time, (100 + priority + waiting/30 s) / service time, and any pair where one job has waited an hour reverts to arrival order. Over the five T-0014 scenarios (100/723, the same without incidents, 60/42, 140/17, 100/946) it completes 309 jobs by 10:00 against 296 for T-0014, lowers priority lateness from 61.8 to 23.3 minutes and the full-clearance cost from €43,050 to €41,333. The price is the tail: P95 waiting rises from 59/19/63/60/61 to 66/22/64/65/65 minutes and the backlog clears up to five minutes later. Hour thresholds of 30, 40, 60 and 90 minutes were compared on all five scenarios; 60 minutes gave the best P95 among settings that completed at least 309 jobs. Serving short jobs first is the classic rule for lower mean flow time, not a guarantee for every truck.

Every three minutes the dispatcher considers up to 64 candidates in priority order. It reserves estimated service work for trucks heading to each terminal and excludes the candidate's own work. Trucks already in an open queue keep their place. An earlier reassignment locks the destination while its capacity is positive and the route remains usable. A blocked route or unavailable terminal allows reconsideration. For feasible current plans, a move must improve completion time and estimated cost by more than half the change tariff plus one tariff per prior redirect, or, for a priority truck, reduce its lateness. Manual commands remain available.

Queue forecasts count work ahead of the selected truck. A single operation uses one position and pauses during announced full shutdowns. Inbound workload is an approximation that ignores exact arrival ordering. In coordinated service, trucks with priority at least 80 precede lower priorities. Sustained high-priority demand can delay ordinary jobs. This heuristic has no global optimality guarantee.

The per-vehicle comparison describes complete simulated trajectories at the same clock time. It does not isolate a causal route effect from queueing or progress through different stages. Road-closure recalculation targets paths using the closed way, and fixed-snapshot routing includes a distance penalty.

## Cargo classes and real terminals (T-0025)

Terminals follow the official plan of concessions and terminals (Port Tarragona, third edition, May 2025): `central` is Moll de Castella (agri-food: Euroports, Noatum, Ership; vegetable oils at Norel; fruit and perishables at Fruport next to the root of the quay), `navarra` is Moll d’Aragó i Navarra (agri-food and bulk: Aralogic, Noatum, Bergé, Euroports bulk terminal), `west` is the border inspection post (PIF). The internal ids stay the same. The plan shows several agri-food concessions on Aragó-Navarra, so that yard now has two service positions like Castella (it had one).

| Cargo class | Body | Service | Terminals |
|---|---|---:|---|
| Container or general cargo | container chassis or curtainsider | 300 s | Castella, Aragó-Navarra |
| Bulk grain | tipper | 380 s | Castella, Aragó-Navarra |
| Soybean and oilseed meal | tipper | 400 s | Castella, Aragó-Navarra |
| Vegetable oil | tanker | 520 s | Castella |
| Fruit and perishables | reefer | 260 s | Castella |
| Cargo pending PIF inspection | container chassis | 430 s | PIF |
| Urgent operating spares | van or rigid truck | 220 s | Castella, Aragó-Navarra |

The default mix repeats grain, container, meal, grain, perishables, oil, container, PIF inspection. Service times, the mix and the second position at Aragó-Navarra are assumptions. Compatibility is enforced for the default assignment, redirects, coordination and scenario arrivals.

The accreditation centre (D) is a service point inside the port, placed from page 2 of the plan next to the fuel station K (OSM node 839469124), about ±150 m; the map labels it as approximate. A driver without a port card and without pre-arrival accreditation stops 47 + 60 s at the lane, drives to D (420 s, two desks, assumption) and returns to the weighbridge.

Five scenarios after T-0025, coordination against FIFO, cutoff 10:00 then clearance without new demand. The numbers changed against the earlier tables because of the new cargo mix and terminal rules, not because of a dispatch change.

| Scenario | Completed FIFO → coordination | Mean wait (min) | P95 wait (min) | Cost at cutoff | Backlog cleared |
|---|---|---|---|---|---|
| 100/723 standard | 42 → 44 | 39.95 → 36.78 | 79.7 → 75.2 | €7,787 → €7,937 | 12:37:01 → 11:45:06 |
| 100/723 without incidents | 67 → 75 | 18.86 → 12.93 | 50.5 → 53.4 | €3,197 → €2,890 | 11:28:01 → 10:43:06 |
| 60/42 | 37 → 40 | 46.38 → 41.71 | 80.1 → 76.8 | €6,269 → €6,292 | 11:17:21 → 10:51:28 |
| 140/17 | 42 → 44 | 33.55 → 30.84 | 79.8 → 75.0 | €7,925 → €8,125 | 13:23:21 → 12:15:51 |
| 100/946 | 42 → 44 | 39.96 → 37.02 | 79.7 → 74.4 | €7,790 → €7,921 | 12:37:01 → 11:45:46 |

Local priority on the standard shift: 45 completed, 40.16 min, €7,804. Coordination makes 27 terminal changes and drives 603 km against 543 km for FIFO. It clears the backlog 26 to 68 minutes earlier and is cheaper only without incidents; with incidents its cost at the cutoff is €23 to €200 higher than FIFO. Fewer trucks finish by 10:00 than before T-0025 because oil and meal take longer and the PIF post no longer serves general cargo.

Pre-arrival accreditation with D, coordination, 20 % occasional drivers, standard shift: with 0 %, 50 % and 100 % accredited before arrival, 31, 18 and 0 drivers pass D and spend on average 18.1, 8.9 and 0 minutes there; 41, 43 and 44 trucks finish by 10:00; total distance is 682, 655 and 603 km. Gate-lane waiting stays under one minute in all three cases, because the delay moves from the lane to the centre.



Each resource has its own level from its own limits: terminals use wind and gust (gust limit 1.35 × the wind limit), gates use visibility (200 m). Yellow from 80 % of a limit, orange from 90 % with half the service positions, red at the limit with none, then 10 minutes of recovery before work resumes. Visibility below 1 km slows trucks by 20 %, below 300 m by half. Started services keep their remaining time. The planner sees only forecasts already announced, and the alternatives panel uses them to estimate when a terminal reopens. These thresholds are demonstration values, not Port regulations.
