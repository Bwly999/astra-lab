# Algorithm Evolution

[简体中文](README.zh-CN.md) · [Experiment protocol](docs/protocol.md) · [Methods](docs/methods.md) · [Results and failures](docs/findings.md)

Evolve dispatch rules for a single machine, inspect how a policy changed, then find a small queue on which it fails. Every node is a scored program with a recorded origin. The browser and command line run the same search locally.

![Recorded ancestry of E0349, its training curve and four test scores](docs/lineage.svg)

**Result in brief.** The selected policy reduced mean normalized delay by **6.54%** relative to the validation-selected single-pass comparator on 112 new queues. It took more time per queue. A tuned comparator with three insertion sweeps and a matched random search both scored slightly better. This experiment supports local refinement. It does not establish an advantage for evolutionary selection or a new optimum.

## Open the lab

Download [index.html](index.html) and open the saved file in a modern browser. It includes the engine, bilingual interface and a completed experiment. It works offline with no installation, server, tracking or API key. To obtain the HTML from GitHub, use the file's download button or extract the repository ZIP first.

1. **Evolution** starts at the validation winner. Select a node or use arrow keys on the selected node. Compare the two parents of a crossover. The lower chart tracks the training leader, which can differ from the winner.
2. **Edit policy** changes weights and sweep order. Mutate or edit a draft, see paired training scores and export the genes. Edits never change the recorded run or access its holdouts.
3. **Results** lists all comparators, matched controls, per-family scores, seed sensitivity and individual losses. Open `test-mixed-02`.
4. **Replay** shows both schedules on a shared clock. Step through the moves in **Repair**, or select **Reduce failure** to turn an 18-job loss into a seven-job counterexample.
5. **Ledger** includes rejected proposals and the random control. Filter by generation or find policies that reproduce an earlier training cost vector. Blank scores mean the evaluation was never run.
6. Change the seed, population or round count in the settings control. **Run evolution** computes a new record. Export the JSON and import it to verify it by recomputation.

## Run from a terminal

Use Node.js 18 or newer. The runtime and main test suite have no third-party dependencies. Run commands in this project directory (`projects/algorithm-evolution`).

```sh
node cli.js help
node cli.js run --out run.json
node cli.js verify run.json
node cli.js replay --file run.json --case test-mixed-02 --rule winner
node cli.js minimize --file run.json --case test-mixed-02 --rule tuned --out loss.json
node cli.js bench --file run.json --reps 15
node cli.js replicate
node cli.js stress --file run.json
npm test
```

Output paths are create-only. Choose another filename to keep an earlier run. Pass `--json` for machine-readable output. Commands that take a report default to [the saved reference](demo/reference.json).

| Command | What it does |
| --- | --- |
| `run --seed 73 --data-seed 2027 --generations 20 --population 24` | Recreate the primary search and all its controls |
| `verify [file]` | Rerun the experiment and deep-compare the entire JSON record |
| `cases --split test --data-seed 2027` | Export synthetic jobs for `train`, `validation`, `test` or `tiny` |
| `replay --case train-mixed-01 --rule E0003` | Reconstruct an actual evaluation, including rankings and accepted moves |
| `minimize --case test-mixed-02` | Reduce a strict loss and certify every final one-job deletion |
| `score --policy examples/policy.json` | Score a draft only on the training partition |
| `solve examples/queue.json --rule exact` | Find the optimum of a small queue by subset dynamic programming |
| `bench` | Time the frozen policies with warmups, shuffled method order and cost checks |
| `replicate` | Compare five preselected search seeds on the same data |
| `stress` | Score the already frozen methods on eight additional datasets |

### Try your own queue

Use a JSON array like [examples/queue.json](examples/queue.json). Each job has integer duration `p` and weight `w` from 1 to 100 and due date `d` from 0 to 16,000. All 1–80 jobs are ready at time zero. Schedules use zero-based input indices. The UI displays the first job as J01.

```sh
node cli.js solve examples/queue.json --policy examples/policy.json
node cli.js solve examples/queue.json --rule sweep
node cli.js solve examples/queue.json --rule exact
```

For this example the selected policy returns `[1,4,2,3,0,5]` and a total penalty of **74**. Exact DP confirms the value. The exact solver refuses queues over 16 jobs.

## What evolves

A feasible schedule runs each job exactly once, in sequence, with no idle time or preemption. It minimizes **Σ w × max(0, C − d)**, where C is the job's completion time. A separate evaluator rebuilds the clock, rejects invalid permutations and computes costs. Fitness is the equal-queue mean of `100 × penalty / (Σ p × Σ w)`. Lower is better.

Each genome contains ten bounded integer feature coefficients, at most eight active, followed by three optional insertion-sweep instructions. A fixed interpreter ranks jobs, constructs an order and applies the specified moves. No proposal is evaluated as source code. The search uses elitist selection, tournaments, mutation, crossover and occasional random roots. The random arm matches the number of scored policies. Both select on 36 training queues and choose among six finalists on 24 validation queues.

The test generator runs after selection. It creates 48 new queues from familiar families and 64 with unseen structures. Sixteen other small queues get exact solutions. Reusing a data seed reuses the holdout. Choose a fresh one for confirmatory work after inspecting results.

| Recorded evidence | File |
| --- | --- |
| All proposals, parents, rejections, costs and selections | [reference.json](demo/reference.json) |
| Chosen 13-integer program | [policy.json](examples/policy.json) |
| Five search seeds | [replication.json](demo/replication.json) |
| 896 additional frozen-policy queues | [stress.json](demo/stress.json) |
| Seven-job loss with removal witnesses | [counterexample.json](demo/counterexample.json) |
| Timing quartiles, separate from deterministic scores | [timing.json](demo/timing.json) |

## Verify and extend

```sh
npm test
npm run check:evidence
python3 tools/oracle.py --full --study demo/stress.json
```

`npm run check:evidence` regenerates the four deterministic records via the CLI, checks timing metadata, and verifies the bundle and the SVG figure. This includes five full search reruns for the replication table.

The optional Python 3.10+ oracle uses only the standard library. It regenerates jobs independently, evaluates insertions by constructing complete trial schedules and checks exact tiny costs with a forward DP. The full check can take several minutes. Omit `--full` for finalists, baselines and holdouts only.

An optional browser suite uses Python Playwright and Chromium. In an isolated development environment with Playwright installed, run `python3 -m playwright install chromium` then `python3 tests/browser.py`. Use `--browser` to point to an existing Chromium executable. The suite opens the real file offline, exercises both languages and checks for unexpected network requests.

Edit `src/` and `web/`, then rebuild the single-file demo with `node tools/bundle.js`. The evidence chart is generated with `node tools/figure.js`. See [contributing](CONTRIBUTING.md) for the experimental boundaries and extension points.

All benchmark instances are generated by this project. Code, synthetic fixtures and original figures are provided under the [MIT License](LICENSE).
