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

Default 111-vehicle dispatch scenario, fixed 10:00 cutoff, no manual orders. The scenario announces a forecast at 08:20 for the 08:40 gusts and the 09:15 easing. Overtime clearance suppresses further arrivals. Costs are hypothetical (€1.10/km, €36 per waiting hour, €64 per late hour weighted by priority, €18 per terminal change).

| Policy | Completed by 10:00 | Mean wait | Total distance | Terminal changes | Cost at cutoff | Backlog cleared |
|---|---:|---:|---:|---:|---:|---|
| FIFO | 53 | 34.24 min | 591.9 km | 0 | €6,874 | 11:53:55 |
| Local priority | 52 | 34.06 min | 592.3 km | 0 | €6,809 | 11:53:55 |
| Coordination | 53 | 27.91 min | 794.5 km | 81 | €7,966 | 11:06:15 |

Coordination completes as many trucks as FIFO by 10:00, lowers mean wait by 6.3 minutes and clears the backlog 48 minutes earlier. It drives 202.6 km more and makes 81 terminal changes, so under these tariffs its cost at the cutoff is €1,092 higher than FIFO. One high-priority job is overdue by the cutoff in each policy. The comparison does not imply a Pareto improvement.

Effect of the announced forecast on coordination, same events otherwise: with the forecast, 81 changes instead of 135, 189.3 km less driving and €739 lower cost, while mean wait rises from 22.22 to 27.91 minutes. Each earlier change raises the gain required for the next one (hysteresis of €18 per previous change). In this run 66 trucks change terminal, 14 of them more than once and none more than three times. Expected waiting integrates the announced capacity timeline, so a stop that begins while the existing queue is still being served is included. A stricter rule tested on 17.12.2026 with the earlier wait estimate, at most one change per truck unless its terminal is closed, gave 62 changes, €7,621 and 30.09 min mean wait: still costlier than FIFO, so it was not adopted.

The per-vehicle comparison describes complete simulated trajectories at the same clock time. It does not isolate a causal route effect from queueing or progress through different stages. Road-closure recalculation targets paths using the closed way, and fixed-snapshot routing includes a distance penalty.

## Weather alert levels in the road simulator

Each resource has its own level from its own limits: terminals use wind and gust (gust limit 1.35 × the wind limit), gates use visibility (200 m). Yellow from 80 % of a limit, orange from 90 % with half the service positions, red at the limit with none, then 10 minutes of recovery before work resumes. Visibility below 1 km slows trucks by 20 %, below 300 m by half. Started services keep their remaining time. The planner sees only forecasts already announced, and the alternatives panel uses them to estimate when a terminal reopens. These thresholds are demonstration values, not Port regulations.
