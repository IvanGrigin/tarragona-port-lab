# Challenge 2. SEA appointments and gate capacity

The hackathon brief (pp. 5–6) allows teams to cover any part of the trip. The prototype connects advance document clearance, gate admissions and loading appointments. Its 20-minute periods, job records, capacities and travel allowance are demonstration inputs.

## Model

Each booking i has a first requested loading period rᵢ, an earliest feasible loading period eᵢ derived from ETA, a latest acceptable period dᵢ and a positive priority weight wᵢ. Only cleared, active bookings are eligible. A loading appointment in period t reserves a gate admission in period t − 1. In the demo this fixed offset represents the travel and handling allowance between the gate and terminal. If Gₜ₋₁ and Cₜ are the gate and terminal capacities, at most min(Gₜ₋₁, Cₜ) trucks can be assigned to t.

Write xᵢₜ = 1 when truck i is assigned to t and 0 otherwise. Its allowed periods run from max(rᵢ, eᵢ) through dᵢ. Each truck can be assigned at most once. The planner applies these objectives in order.

1. Maximise the number of eligible trucks assigned within their windows.
2. Minimise total weighted deviation Σᵢ,ₜ 20 wᵢ(t − rᵢ)xᵢₜ.
3. For equally good plans, minimise Σₜ Lₜ², where Lₜ = Σᵢ xᵢₜ is the planned load per period. This favours smoother gate usage among plans with the same weighted deviation.

## Why the planner is exact for this model

Create a source edge of capacity one per eligible truck, one edge from each truck to each of its allowed periods, and one unit-capacity period-to-sink edge for every available place. Each integer flow corresponds to a feasible assignment. Conversely, every feasible assignment can be encoded as a flow of the same size. No source-to-sink path in the residual network means the assignment size is maximal.

For n bookings, multiply each truck-to-period edge's weighted deviation by n² + 1. Give the consecutive places in each period marginal costs 1, 3, 5 and so on. The cheapest Lₜ places cost Lₜ². The sum of squares is at most n², so it can resolve ties without changing which weighted deviation is optimal.

Initially all usable edges have nonnegative costs. Augmenting along a cheapest residual path preserves minimum cost at the new flow value. To see the induction, take the difference between any competing flow with one extra unit and the previous optimum. It decomposes into a residual source-to-sink path and cycles. Each cycle has nonnegative cost, since a negative cycle would contradict optimality of the previous flow. The proposed cheapest path therefore costs no more than the difference. Reverse edges let each augmentation revise earlier assignments.

With V vertices, E residual edges and F appointments, the Bellman–Ford implementation uses O((F + 1)VE) time and O(V + E) storage. These bounds apply to the appointment planner. The separate road simulation has its own performance model.

## Data and interpretation

The traffic before scheduling comes from the earliest feasible periods of the eligible demo bookings. The scheduled admissions are plan outputs under the capacity limits. Public monthly Eix Transversal totals count movements in both directions. Estimating 20-minute traffic and validating the model on port activity would require timestamped In–Out records and a separate SEA extract (assigned windows, actual operations and status). Those extracts are listed in the brief.

The comparison uses a greedy first-come, first-served policy under the same windows and resource capacities. Trucks are processed by gate ETA, with input order breaking ties. Each plan's weighted deviation covers its own assigned set.

The separate gate queue estimate holds the accepted set fixed. For arrivals Aₜ and gate capacity g, the backlog obeys Bₜ = max(0, Bₜ₋₁ + Aₜ − g), starting from zero. The sum of 20Bₜ over all periods, including periods needed to clear the final backlog, gives simulated truck-minutes waiting. The comparison uses the same accepted trucks at their earliest feasible times and at their advised admission times. It assumes compliance and no unscheduled traffic. Actual queue delays, administrative processing and transport costs would require separate observations.

## One time model across the site (T-0043)

| Place | Unit | How it maps |
|---|---|---|
| Carrier, dispatcher and gate accounts | 1-hour gate window, ±30 min grace at the gate | the booking |
| SEA planner (this page, dispatcher "Plan loading periods") | 20-minute loading period | three periods per gate hour; hourly terminal capacity c is split into ⌊c/3⌋ per period, the remainder to the first periods, so the three sum to c |
| Gate forecast (forecast page, dispatcher) | hour | the booked hour, spread by the assumed punctuality |
| Approach at 20 km | the booked window (60 min by default) | the same booking |

In the dispatcher the bookings of one terminal and day become SEA jobs: start = first period of the booked hour, end = last period of the next hour (a truck may slip by one hour), weight 3 for urgent cargo, 1 otherwise. The plan gives each truck its 20-minute loading period; a truck the plan puts in the next hour can be moved with one click, which re-signs its pass and messages the carrier. Code: `periodCaps` and `accountsToSEA` in `sea.js`, test in `test_sea.cjs`.
