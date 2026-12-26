# AE-1 results and failure analysis

[Home](../README.md) · [Frozen protocol](protocol.md) · [Methods](methods.md) · [Machine-readable record](../demo/reference.json)

## What the search found

The primary run used search seed 73 and data seed 2027. The training and selection protocol was recorded in the [original protocol](protocol.md) before test generation. Both arms started from the same five founder programs. Evolution made 480 proposals across 20 rounds, scored 454 and rejected 26. Of those rejections, 12 were duplicates, nine exceeded the weight limit and five exceeded the active-term limit. The independent random arm needed 456 proposals for the same 454 scored programs. Each arm evaluated 16,344 training schedules.

At generation 14, a mutation of E0298 added a coefficient of +3 on clipped slack. E0349 then used this priority expression at each dispatch.

```text
19 Q(ln w) − 16 Q(ln p) − 20 Q(s / μ) − 9 Q(ln(1 + s / p))
+ 3 Q(min(1, s / μ)) + 4 Q(min(1, s / μ) × ln w)
```

It followed the greedy order with forward, forward and earliest-due-date insertion sweeps. See the [feature definitions](methods.md#a-candidate-program) and [actual genes](../examples/policy.json).

Training delay fell from E0298's 3.6595% to 3.6567%. All six training finalists tied at 3.6567%. A simpler one, E0430, ranked first on training, but its 4.1947% validation delay exceeded E0349's 4.1909%. Four finalists tied even on validation, so the deterministic active-gene and ID tiebreak chose E0349. Only the chosen policy reached test.

Evolution yielded **355 distinct training cost vectors** from 454 distinct accepted genomes. The random arm yielded 454. The evolved finalists shared all priority coefficients. Limited behavioral diversity is a plausible explanation for the search's weaker performance against the matched controls. These observations do not establish causality. A future experiment could penalize behaviorally redundant programs and evaluate on a new dataset.

## Primary comparison

The train-tuned ATC parameter was k = 1. On validation this rule had 4.3048% normalized delay, the lowest among the six conventional single-pass rules. It therefore remained the reference even though other one-pass methods performed better on test.

| Method | Mean delay ↓ | Method minus E0349, pp | E0349 wins / ties / losses | Median µs per queue |
| --- | ---: | ---: | ---: | ---: |
| Matched random search R0057 | 3.0851% | −0.0108 | 16 / 71 / 25 | 93.25 |
| Tuned ATC + fixed three sweeps | 3.0872% | −0.0087 | 9 / 83 / 20 | 74.76 |
| **Evolved E0349** | **3.0959%** | 0 | — | **111.75** |
| ATC + three best moves | 3.1187% | +0.0228 | 39 / 51 / 22 | 57.75 |
| WMDD | 3.2459% | +0.1501 | 88 / 16 / 8 | 9.42 |
| ATC, k = 2 | 3.2693% | +0.1734 | 77 / 30 / 5 | 9.80 |
| Tuned ATC, k = 1 | 3.3123% | +0.2165 | 65 / 42 / 5 | 9.87 |
| E0349 without sweeps | 3.4515% | +0.3556 | 74 / 38 / 0 | 47.10 |
| MDD | 4.3678% | +1.2720 | 76 / 33 / 3 | 8.70 |
| EDD | 6.6333% | +3.5375 | 79 / 33 / 0 | 7.74 |
| WSPT | 7.4401% | +4.3443 | 111 / 1 / 0 | 8.86 |

The main difference is **+0.2165 percentage points** or **6.54% relative reduction** from tuned ATC. A 2,000-draw paired bootstrap, stratified by family, gave a descriptive 95% interval of **[+0.0981, +0.3808] pp**. It only quantifies resampling variation within this synthetic design. It does not cover model selection, benchmark design, repeated search or deployment conditions.

The unrefined evolved priorities were worse on average than tuned ATC. E0349's sweeps saved 0.3556 pp relative to its own priorities. Sweeps are explicitly monotone, so this ablation is expected to produce no losses. Matched random search and fixed sweeps both beat E0349 in mean delay. **The run does not show that evolution is better than either control.** These numbers compare the selected programs, not the best imaginable member of each method class.

The primary search including controls and holdouts took about 2 seconds in one Node.js 24 run. The timing column reports [a separate measurement](../demo/timing.json) with three warmups, shuffled method order and 15 batches of all test queues. Each value is a median of batch averages including preparation, solving and independent checks. The evolved solver took about 11.3 times as long as tuned ATC here. Timing depends on the engine and load. The timings describe this implementation, not theoretical lower bounds.

## By structure

| Family | E0349 | Tuned ATC | E0349 wins / ties / losses |
| --- | ---: | ---: | ---: |
| Mixed | 3.0329% | 3.2475% | 9 / 6 / 1 |
| Tight | 9.0308% | 9.1413% | 16 / 0 / 0 |
| Loose | 0.0089% | 0.0099% | 1 / 15 / 0 |
| Clustered deadlines | 1.8186% | 1.9919% | 13 / 3 / 0 |
| Uneven durations | 1.3685% | 2.2324% | 11 / 5 / 0 |
| Correlated weights | 5.3744% | 5.3831% | 7 / 6 / 3 |
| Longer queues | 1.0370% | 1.1804% | 8 / 7 / 1 |

Across 48 new queues of the three familiar types the difference was +0.1087 pp. Across 64 queues with four unseen structures it was +0.2973 pp. Uneven durations account for much of this improvement. Fifteen of sixteen loose queues tied. Relative gains can be misleading near zero delay.

## Robustness checks

[Five fixed search seeds](../demo/replication.json) gave differences from tuned ATC ranging from +0.2126 to +0.2280 pp on the **same** test data. Evolution beat matched random search in two of five runs and the three-sweep control in one. The primary run remained seed 73.

[The follow-up](../demo/stress.json) was specified after these results and documented before evaluating the additional queues. It fixes all selected policies and k, then generates 896 queues using data seeds 31001–31008. This is additional sampling from the same generators.

| Frozen method | Mean delay ↓ | E0349 wins / ties / losses |
| --- | ---: | ---: |
| Tuned ATC | 3.0433% | 584 / 247 / 65 |
| E0349 | 2.8755% | — |
| Fixed sweeps | 2.8666% | 83 / 648 / 165 |
| R0057 | 2.8627% | 162 / 523 / 211 |

The relative reduction against the single-pass comparator was 5.52%. Both matched controls again had lower mean delay. This reinforces the practical distinction between improving on a cheap dispatcher and justifying a search strategy.

## A local minimum that can be proved by enumeration

In `test-mixed-02` the evolved policy cost 2,231, versus 2,142 for tuned ATC. The [reducer](../demo/counterexample.json) needed 54 deletion probes and removed 11 of 18 jobs without changing due dates. The remaining seven jobs are shown in their original input order.

| Original label | Duration | Due | Weight | E0349 position | Tuned ATC position | E0349 minus ATC if removed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| J02 | 11 | 35 | 8 | 2 | 2 | −38 |
| J04 | 22 | 17 | 9 | 1 | 1 | 0 |
| J06 | 24 | 52 | 7 | 3 | 7 | 0 |
| J11 | 16 | 67 | 8 | 4 | 5 | 0 |
| J14 | 10 | 35 | 3 | 7 | 4 | −18 |
| J15 | 14 | 89 | 10 | 5 | 6 | 0 |
| J17 | 8 | 9 | 3 | 6 | 3 | −70 |

The evolved order costs **596**. Every one of the 42 ordered single-job moves costs at least **602**. A strict-improvement sweep cannot escape. Exhaustive enumeration of all 5,040 orders finds four orders better than 596 and exactly one optimum, **560**, also reached by tuned ATC and subset DP. Removing any one remaining job eliminates the strict loss. This proves single-deletion minimality for this derived queue, not global minimality across possible subsets. It is excluded from the benchmark.

```sh
node cli.js minimize --case test-mixed-02 --rule tuned
node --test tests/diagnostics.test.js
```

Separately, E0349 matched 15 of the 16 tiny exact solutions. Its miss was `tiny-tight-14`, cost 375 against an exact 371. No optimum claim is made for the larger test queues.

## Reproducibility

The independent Python oracle regenerates cases and re-solves schedules using full insertion trials. The full check verified **35,084** primary schedule scores and **9,856** fresh-study scores. The Node runner separately regenerates the complete search, lineage and bootstrap statistics.

```sh
node cli.js verify demo/reference.json
python3 tools/oracle.py --full --study demo/stress.json
```
