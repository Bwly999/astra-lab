# Methods and implementation

[Protocol](protocol.md) · [Evidence](findings.md) · [Home](../README.md)

## The scheduling problem

One always-available processor handles all jobs in a queue. Every job is ready at time zero. There are no setup times, preemptions, machine outages or idle intervals. Each job i has integral processing time pᵢ, due date dᵢ and positive weight wᵢ. Completion Cᵢ is cumulative processing time through i. An overdue job contributes a linear penalty. The objective for a queue is

```text
minimize    L(π) = Σᵢ wᵢ max(0, Cᵢ(π) − dᵢ)
subject to  π is a permutation of all input positions
```

Positive weights and all-ready jobs mean inserted idle time can only maintain or increase the cost of a fixed order. The input domain is 1–80 jobs, p and w in 1–100 and d in 0–16,000. This keeps all raw costs integral and at most 64 million. A job may be late. A missed or repeated job invalidates the schedule.

[The auditor](../src/audit.js) receives only job data and job indices. It validates lengths, integer ranges and uniqueness before rebuilding the running clock and cost. It verifies the final makespan and penalty range. Unexpected solver errors stop the run. A malformed proposal or duplicate is recorded with a rejection reason before solving.

For a collection of queues, average their individual normalized delays

```text
D = 100 L / ((Σᵢ pᵢ) (Σᵢ wᵢ))
```

This is a weight-averaged delay as a percentage of the queue's makespan. It lies in [0, 100]. The denominator is constant within a queue, so the normalization preserves its ranking. Means are rounded to 12 decimal places in records. Rankings break equal training means by fewer active genes, then by earlier proposal ID.

## Queue generator

[Source](../src/corpus.js) · `node cli.js cases --split test --data-seed 2027`

Each split, family and serial number has its own label, such as `jobs/test-mixed-02`. Seeded FNV-1a label mixing and Mulberry32 draws keep queue draws independent of search settings. All ranges below use inclusive uniform integer draws. The standard queue draws 18–36 jobs with p in 1–24 and w in 1–10. Draw a center c and spread h in percent of the makespan P. Use h in 20–65. For each job draw an offset u in [−h, h] and set `d = max(0, round(P × (c + u) / 100))`.

| Family | Construction | Availability |
| --- | --- | --- |
| mixed | c in 35–75 | Train, validation, test |
| tight | c in 18–40 | Train, validation, test |
| loose | c in 70–93 | Train, validation, test |
| cluster | Due percentages independently drawn from 22, 51, 86 with ±2 jitter | Held out |
| uneven | 78% chance of p in 1–5, otherwise 40–85 | Held out |
| linked | w = 1 + floor(0.75p) + uniform integer 0–2 | Held out |
| long | 52–76 jobs | Held out |

Unspecified parameters use the mixed distribution. The tiny audit cycles over the first six families with independently seeded 7–12 job queues. The train, validation, test and tiny sizes are 36, 24, 112 and 16 respectively. Tests check that the reference queues differ in both names and job data across partitions.

## Conventional algorithms

Let t be the current clock, μ the mean duration of remaining jobs, and s the positive slack `max(0, d − t − p)`. Ties choose the lower input index. All single-pass methods recompute priority whenever they dispatch a job. Static rules could be sorted more cheaply in a specialized implementation. The timing comparison measures the common dispatcher in this repository.

| Key | Selection rule |
| --- | --- |
| `edd` | Earliest due date, smallest d |
| `wspt` | Weighted shortest processing time, largest w/p |
| `mdd` | Modified due date, smallest max(p, d − t) |
| `wmdd` | Weighted modified due date, smallest max(p, d − t)/w |
| `atc` | Apparent tardiness cost, largest (w/p) exp(−s/(kμ)), k = 2 |
| `tuned` | Same ATC formula, k chosen by minimum training mean over 0.25, 0.5, 1, 1.5, 2, 3, 4, 6, 8 |
| `insert` | Start with `atc`, take up to three globally best strictly improving single-job reinsertions |
| `sweep` | Start with `tuned`, make forward, reverse and forward reinsertion sweeps |
| `raw` | Use the selected genome's dispatch priorities with all repair instructions disabled |
| `random` | Winning genome from matched random search |
| `winner` | Winning genome from evolution |
| `exact` | Subset DP on at most 16 jobs |

The ATC implementation compares log priorities to avoid exponential underflow. Grid ties favor the first k. The comparator is the best validation mean among the six single-pass methods, with ties in the table's order.

The weighted dispatching literature motivates the baselines. See [Vepsäläinen and Morton, 1987](https://doi.org/10.1287/mnsc.33.8.1035) for priority rules with weighted tardiness costs and [Kanet and Li, 2004](https://ecommons.udayton.edu/mis_fac_pub/25/) for WMDD. The code and fixtures here are original.

## A candidate program

[Interpreter](../src/policy.js) · [Example](../examples/policy.json)

A candidate is an array of exactly 13 integers. The first ten genes are coefficients in [−24, 24] with one to eight nonzero values. For every remaining job compute the following features. Define late = max(0, t + p − d), b = min(1, s/μ), R = total remaining processing time and ρ = the fraction of R due by t + R/2.

| Zero-based position | Feature |
| --- | --- |
| 0 | ln(w) |
| 1 | ln(p) |
| 2 | s/μ |
| 3 | ln(1 + s/p) |
| 4 | b |
| 5 | min(1, late/p) |
| 6 | min(1, s/p) |
| 7 | b ln(w) |
| 8 | b ln(p/μ) |
| 9 | ρ s/μ |

Quantize each feature by `Q(x) = floor(1024x + 0.5)`, multiply by its coefficient, and select the largest sum. Lower input index wins a tie. Quantization precedes multiplication. The seeded founder programs therefore approximate several conventional rules but need not agree on every tie.

Genes 10, 11 and 12 each choose one sweep instruction, in program order.

| Code | Visit order frozen at the start of that sweep |
| --- | --- |
| 0 | Skip |
| 1 | Forward in current sequence |
| 2 | Reverse in current sequence |
| 3 | Highest current weighted penalty first |
| 4 | Longest duration first |
| 5 | Lowest weight per processing time first |
| 6 | Earliest due date first |

For a sorted visit order, ties use input index. For each visited job, try all destinations in the *current* schedule, immediately applying its best strict improvement. Ties use the smallest destination. A complete unchanged sweep stops the program because all single-job moves were checked in an unchanged state.

Moving one job of length p earlier shifts each crossed completion by +p. Moving it later shifts them by −p. Everything outside that interval keeps its old cost. Accumulating crossed-job changes lets the solver evaluate all destinations in linear time per job. The independent Python oracle instead constructs trial orders and evaluates them from scratch.

The dispatch stage and each full sweep take O(n²) time. At most 3n(n−1) alternative positions are examined. Working memory is O(n) for ordinary solves and O(n²) for detailed replay rankings. The exact solver uses O(n2ⁿ) time and O(2ⁿ) memory.

## Evolution and the control arm

1. Start with five fixed, reference-inspired programs and fill the remaining founder slots with random genes. Every new root uses positive weight importance and negative processing-time importance. This inductive bias is shared with the random-search control.
2. Rank only by the training objective, then active-gene count and ID. Pool size is at most the configured population. At later rounds 8% of proposals are new random roots. For the rest, draw a three-way tournament with replacement. With probability 0.45, select a distinct second parent through another tournament and uniformly mix individual genes.
3. Apply one edit with probability 0.66, otherwise two or three. Edits may reset, replace or perturb a coefficient, or change a sweep code. Check the candidate against the grammar. For deduplication, divide coefficients by their positive greatest common divisor and ignore skipped instructions. This catches some equivalent programs, not every possible behavioral equivalence.
4. A rejected proposal consumes one slot. Score every accepted proposal on all 36 training queues. Merge with surviving elites and truncate by rank. Retain the six best distinct scored programs at the end, or all if fewer exist.
5. Select on the 24 validation queues. Break equal validation means by training rank. The independently drawn random control has the same founders and training-evaluation count, with a hard cap of three attempts per target evaluation on average. A failure to match aborts the run.
6. Freeze both winners, tuned k and conventional comparator. Only then construct test and tiny queues. All methods use the same instance order.

Search seeds and data seeds are unsigned 32-bit integers. Bounds are 1–48 rounds including founders, 8–40 proposals per round, at most 1,920 evolutionary proposals and at most 5,760 random control attempts. No generated source, file access, network or time measurements enter candidate evaluation.

## Exact audit and reproducibility

For a job set S let P(S) be its total processing time. Fix any final job j. Its finish is P(S), regardless of previous order. The minimum cost is

```text
F(∅) = 0
F(S) = min over j in S of F(S minus j) + wⱼ max(0, P(S) − dⱼ).
```

Every feasible order ends with some j, and a best prefix can always be followed by j. This proves the recurrence by induction on set size. The solver stores a minimizing last job, rebuilds a full order and independently audits its cost. Exhaustive tests cover small fixtures. The separate Python checker uses a forward recurrence.

[The report](../demo/reference.json) stores every scored candidate's raw queue costs and every rejection. Recreate queue i from the split and data seed. The i-th cost corresponds to the i-th generated queue. IDs in each log are one-based and index the array at ID minus one. Parents refer to earlier rounds of the evolution arm. `finalists[0]` selects that arm's winner. Test and tiny scores are scoped to the frozen method list. Runtime is recorded separately. Floating-point library differences near a rounding threshold could affect extreme custom cases. Verification checks the actual record rather than assuming portability.
