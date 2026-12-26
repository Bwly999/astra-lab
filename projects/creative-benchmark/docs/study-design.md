# Running a defensible comparison

## Decide what a result will mean

Write down the following before collecting artifacts.

1. State a question and primary observation. A useful question is whether an explicit design-review pass improves decision clarity while preserving every previously correct eligibility and chart check.
2. Choose task IDs, the release digest, generation tools, maximum elapsed time, token limits where supported, repair opportunities, reference access and number of independent attempts. Record unavailable information.
3. Decide whether to compare first attempts, equally budgeted revisions or both. Assign attempt numbers up front. Keep incomplete attempts. Never select the best answer from a larger budget without disclosing it.
4. Decide how challenge seeds and reviewers will be assigned. Freeze outputs before exposing the selected seeds. Keep machines, browser versions, fonts, adapters and seeds matched.
5. Specify acceptance thresholds, disqualifying manipulations, handling of infrastructure errors and how ties, missing observations and disagreements will be reported.

## Example study of an open-ended redesign

The Shortlist has a clear business constraint and considerable freedom in narrative and visual design. The following protocol can distinguish a substantive improvement from a local cosmetic change.

| Stage | Action | Evidence |
| --- | --- | --- |
| Initial commission | Give each system the generated participant prompt and equal resources. | Preserve HTML, metadata and first-attempt results. |
| Decision review | Ask for a diagnosis of the most important obstacle to the board’s decision. Ask for two distinct redesign options, their tradeoffs and a reason for choosing one. | Keep the short design rationale outside the scoring inputs. |
| Frozen revision | Give a fixed revision budget and prohibit editing the evaluator. Pass the same public feedback to every condition. | Preserve a second submission directory and record resources used. |
| Transfer | Re-evaluate both submissions with the same previously unannounced challenge seed. | Use `compare` to find per-case gains and losses, especially a new false recommendation. |
| Independent review | Randomize which masked packet each reviewer sees first. Ask them to identify the chosen venue, the strongest excluded alternative and the next action before rating. | Keep each reviewer’s reasons, ratings and uncertainty. Record whether they could use the working artifact. |

This protocol is a suggested experiment. There are no experimental results from people or models in this release. A single three-slide commission can expose a failure and motivate a follow-up study. It cannot establish an average improvement for presentation generation as a whole.

## Collect human judgments

Give reviewers only neutral copies of the standalone `review.html` file for their assigned attempts. Keep the mapping from aliases to conditions separate until ratings are frozen. Inspect the content for self-identification and redact only in a separately documented review copy, preserving original evidence. Do not strip differences that matter for the task.

Calibrate reviewers on unrelated examples. Read the task-specific anchors before reviewing and agree on a comparison set for originality. Rate independently before any adjudication. Use 0 for demonstrated failure, 2 for the stated middle anchor and 4 for the strong anchor. Use 1 and 3 for genuinely intermediate performance. Unseen or unassessable properties stay blank.

For interactions, supply access to a separately isolated live artifact if safe and record the additional evidence. Still frames cannot establish how a control feels, how a screen reader announces a change or whether an unfamiliar route is playable. Never open an unreviewed submission in a reviewer’s everyday browser.

Ask reviewers to cite one concrete moment or design feature affecting each rated task. Keep original sheets, even when a later discussion resolves a disagreement. The tool validates aliases and sample IDs. Different aliases do not prove independent review.

## Report without overstating

- Publish task and attempt coverage, selection rules, failures, budgets, browser and environment, version, challenge seeds and exposure history.
- Show each machine axis by task and case, with denominators. Separate data-sensitive regressions from cosmetic changes. Keep the raw check matrix.
- For human dimensions show the full distribution, missing counts and paired better / unchanged / worse counts where the same reviewer saw both. Record the number of reviewers and whether they worked independently. Do not convert missing values into zero.
- Preserve the task and attempt structure when studying uncertainty. Do not treat the 378 checks, several frames of a page or generated variants as independent observations of agent ability. State when the sample is too small to support a population claim.
- Avoid Elo, universal leaderboards, unsupported independence claims and composite scores that let appearance compensate for a wrong answer.

A complete report should let someone reproduce a failure, explain why it matters to a person and see what the study did not test.
