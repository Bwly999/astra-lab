# Experiment AE-1

This protocol was written before evaluating the test partition. The evidence
unit is a synthetic queue of all-ready batch jobs on one machine. Cases share
generation procedures, so inference below is descriptive. This is a search
over bounded heuristics. It cannot establish scientific priority.

## Outcomes

The machine has unit speed, no setup, no idle slots, no preemption. Job i
has integer duration p, due date d, positive weight w. All jobs are available
at time zero. A solution is a permutation of zero-based job indices.
Completion C is the running sum of durations, and the sole queue objective
is to minimize **sum w × max(0, C − d)**. Jobs may finish late. Idling cannot
improve this objective. A separate evaluator reconstructs all C and rejects
missing, repeated, non-integer or out-of-range indices.

For comparison across queues use **mean normalized delay**. Each queue
contributes 100 × cost / (sum p × sum w), in percentage points of its
makespan. Smaller is better. Each queue has equal weight. Compare paired
costs, counting lower/equal/higher as wins/ties/losses. Report relative
reduction in the mean against the *validation-selected* conventional
one-pass comparator. If its mean is zero, that reduction is undefined.
Show the strongest counterexamples and the results of slower local search.

## Fixed decisions

- Search seed 73, independent dataset seed 2027, 20 rounds including
  founders, 24 proposals per round. No early stopping or extra retries
  for rejected proposals. Retain the six best distinct genomes by train
  mean, breaking ties by nonzero term count then proposal ID. Choose
  the champion by validation mean with train ranking as a tiebreaker.
- Include a control with the same founders and as many scored policies
  as evolution, replacing breeding with independent random draws. Use
  the same train and validation procedure. Retain both winners.
- Compare EDD, WSPT, MDD, WMDD, ATC (k = 2), and ATC with k chosen on
  training from [0.25, 0.5, 1, 1.5, 2, 3, 4, 6, 8]. Freeze the best
  conventional one-pass rule by validation. Also report ATC (k = 2)
  with up to three best-improving single-job insertions, separately.
- Training and validation use 12 and 8 cases per family respectively
  across mixed, tight and loose queues. Test uses 16 new cases for
  each of these families and 16 each for four held-out structures
  (clustered due dates, uneven durations, correlated weights and longer
  queues). Test is materialized only after all choices are fixed.
- Primary comparison is the 112 test queues. Report familiar and new
  structures separately. For the paired mean difference use 2,000
  fixed-seed percentile bootstrap resamples within each family, keeping
  equal family counts. This interval does not cover search randomness,
  model selection or real-world distribution uncertainty.
- Separately solve 16 tiny fresh queues exactly by subset DP. Only this
  group is used to report exact gaps. Do not tune against test or tiny
  queues. Audit robustness across search seeds 11, 29, 47, 73 and 101
  without replacing the primary seed or pooling observations across seeds.
- Training uses no test scores, time measurements or complexity bonuses.
  All scores are retained, including weak candidates, unsuccessful trials
  and validation losses. Duplicate or out-of-grammar proposals have no
  fabricated scores. Elites are kept in memory, not rescored each round.
  A rerun with the same data seed reuses the test set. Use a fresh unseen
  data seed for a new confirmatory study after exploring these results.

## Design revision before test evaluation

During development on training and validation queues the first priority-only
grammar produced small gains on training. We also examined a two-job
interchange, short-horizon exact ordering and insertion sweeps on these
development partitions. Validation numbers are therefore development results.
Before opening test or tiny instances we extended the grammar with a sequence
of up to three insertion sweeps. A sweep freezes a visit order, visits every
job once and accepts its best strictly improving reinsertion into the current
schedule. The search evolves both priority coefficients and visit programs.
The same genome space is used by random search. Nonzero sweep instructions
count toward the complexity tiebreak, in addition to priority features.

Two diagnostics are fixed alongside the original one-pass comparison.

1. Give the train-tuned ATC rule three sweeps, forward, reverse, forward.
   This shares the same maximum of 3n(n−1) insertion neighbors as the
   evolved method, even though the actual work can differ. Include the
   original steepest-three-moves comparator as well.
2. Remove all sweeps from the chosen genome, keeping priorities fixed.
   This is a post-selection ablation. It is not a search for the best
   priority-only genome. Claims about the value of evolution should compare
   against the matched controls, not just the unrefined dispatch rules.

## Follow-up after the primary run

Two descriptive analyses were designed after inspecting the primary results.
They do not change the original algorithm, chosen genome or comparison.

- Fix both winners, the tuning parameter and the one-pass reference from
  the original run. Without training or changing any weights, run every
  non-exact method on the test partition of eight different corpus seeds,
  31001 through 31008. Skip the original data seed in that range and extend
  by one if needed. This adds 896 cases from the same seven generators.
  Retain per-case costs and paired scores for all methods. This probes
  sensitivity to sampled queues, not to a new real-world distribution.
- On any strict test loss, try removing a single job at a time in original
  index order. Keep the first deletion that preserves a strict loss, retain
  due dates and restart. Return the surviving queue, the original indices,
  deletion history, a witness for every final one-job deletion, and an exact
  optimum when no more than 16 jobs remain. This is deletion-minimal, not
  necessarily the smallest possible counterexample. These derived cases are
  excluded from all reported benchmark statistics.
