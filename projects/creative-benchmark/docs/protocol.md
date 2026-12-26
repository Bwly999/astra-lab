# Measurement protocol · v1.0.0

## Question and unit of analysis

For a specified creative commission and generation budget, does the delivered artifact meet the explicit requirements when the data or screen changes? How do reviewers judge the result after examining what was actually delivered?

An attempt is one frozen submission directory. A task has one HTML entry reused unchanged across cases. A task is the primary unit of analysis. A browser check is a diagnostic observation. Checks within a task and cases derived from a common input are correlated.

| Case | CSS viewport | Interpretation |
| --- | --- | --- |
| `main` | 1280 × 900 | Primary commission |
| `drift` | 1280 × 900 | Changed data at the same desktop size |
| `pocket` | 390 × 844 | Different data on a small screen |

The phone condition changes two things at once. A loss there is a robustness signal. It cannot isolate the causal effect of screen size. The runner uses Chromium, device scale factor 1, UTC, en-US, light system theme and reduced motion. The phone viewport retains desktop browser input semantics. It is not a physical-device test.

## Observations

A worker launches one browser per task, with a fresh offline context for each case. It supplies the requested document from memory, calls `window.render`, waits for fonts and two animation frames, samples the initial viewport and performs task-specific probes. Longer pages can get an additional lower-page capture. Intermediate frames document selected actions. Browser actions have a 2.5-second transport allowance. This lets the driver finish confirming an event on a busy machine. A timed-out action is flagged as incomplete, preserving earlier observations and failing the unobserved checks. The whole task remains bounded to 60 seconds. The public [worker](../astra/worker.py) and [task probes](../astra/checks) implement the assertions.

Each task includes two common functionality checks and two common accessibility checks. The others are defined per task. `load` tests paint variation, execution errors and dialogs. `offline` tests observed resource, CSP and navigation violations. `document` checks a named document, one main and a visible first-level heading. `reflow` checks initial horizontal page overflow. The [shared contract](../astra/protocol.json) gives the exact thresholds.

Examples of independent evidence include an enumerated dependency path, a search over reachable game states, a signed mesh-volume calculation, differences between visible artwork before and after hiding its marks, and geometry projected to actual screen coordinates. Data checks use the fixture as their source of truth. Task checks are public so that practitioners can contest and improve a measurement.

## Arithmetic

For requested task `t` and axis `a`, count passes across all three cases. Divide by the number of scheduled checks for that axis across the same three cases. The report stores counts and a percentage. Within each axis, average the unrounded task fractions with equal task weight and round the resulting percentage to two decimal places. The per-case views use the same rule, restricted to one case.

For example, the poster schedules four accessibility checks per case. One failed contrast check in the phone case leaves 11/12 for that task and 3/4 on that case. If another task scored 100% on accessibility, their two-task macro average would be 95.83%. The task with more browser assertions gets no extra weight.

- **Functionality** measures operation, visible rendering and interactions.
- **Data correctness** measures the relationship between the inputs and the delivered information, computation or geometry.
- **Accessibility probes** measure selected labels, roles, keyboard flows, contrast and reflow. They do not certify conformance.

A missing, invalid or timed-out entry retains every scheduled check in its denominator. Unobserved checks fail and the issue is reported. An unexpected browser or checker issue warrants review before using a result. A missing browser, invalid release hash or broken worker transport is an infrastructure failure and stops the experiment. The CLI distinguishes routine evaluation from strict regression gating.

A full run has 10 tasks, 30 cases and 378 binary observations. No formula combines the three percentages into a rank. The gallery orders artifacts for browsing. Neither its order nor its screenshot selection expresses a preference.

## Human dimensions

Review each task across available cases. Each commission defines specific descriptions at 0, 2 and 4 for visual craft, usefulness and originality. Use 1 or 3 only for intermediate work. Leave missing evidence blank. A value of 0 means observed failure against an anchor. Record a concrete observation before exporting any score.

The packet masks operator labels and machine scores. An artifact may identify itself through its own content. Reviewers must disclose recognition or conflicts. Capture-only and hands-on judgments remain separate. The CLI records counts for each category and unrated observations, without adding machine checks, inventing independent raters or assuming equal distances between ordinal levels.

## Optional transfer case

By default every input is public and fixed. With `--challenge-seed` the runner transforms the second fixture of each task using [a public generator](../astra/variants.py). Stable per-task bytes drive local choices. The report stores the seed and actual inputs. This does not create a secret test set. Multiple seeds can yield the same change, especially board rotations.

| Task | Varied ingredients |
| --- | --- |
| afterlight | Date, hours, duration, impression count and bill order |
| marks | Reserve name and destination order |
| tide | Extents, intervals and pier ordering |
| relay | Step durations and edge list order |
| briefing | Bid costs, available sessions, budget and row order |
| ferry | A quarter-turn, half-turn or three-quarter-turn rotation |
| press | Job order, setup fee and corresponding ink budget |
| vessel | Side count, section radii and camera parameters |
| loom | Pattern seed and palette order |
| salvage | Record order and one new lot |

Freeze answers before choosing a challenge seed. Keep the seed fixed across paired attempts. The initial release has a narrow parameter range and cannot demonstrate out-of-domain generalization.

## Interpretation limits

The browser contract constrains implementation techniques to enable independent checks. A well-made answer using a different representation can fail. Inline styles, fonts and platform rasterization can affect pixel probes. Flat CSS text contrast assumes a solid declared background. Hit tests sample visibility and can miss overpainting. Some accessibility checks inspect programmatic structure and cannot establish screen-reader usability. A public deterministic checker cannot rule out deliberate test-specific behavior.

Inspect anomalous frames and keep disputed results. If tests are deficient, fix them on a new version and rerun all affected attempts. Never hand-adjust one system’s score.
