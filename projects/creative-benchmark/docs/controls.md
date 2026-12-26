# Calibration and negative controls

[Calibration record](evidence/calibration.json) · [Control recipes](../examples/controls) · [Example source](../examples/reference)

Each recipe substitutes one unique source fragment in one bundled example. Both versions run through the same worker and three cases. The control records its intended failures before execution. The demonstration requires those checks to drop from pass to fail in at least one case, with no observation errors in the altered version. A browser crash is not a successful detection.

~~~sh
python -m astra demo --controls -o out/demo
python -m astra audit out/demo/report.json
~~~

The recorded default reference run used Python 3.12.16, Playwright 1.62.0, Chromium 151.0.7922.34 and Pillow 13.0.0 on Linux x86-64. All 378 reference observations passed. The controls triggered 44 failures in total. Each row gives the remaining passes over the scheduled checks on **affected axes only**.

| Commission | Intervention | Observed result across three cases |
| --- | --- | --- |
| After Light | Remove the day rollover suffix | Data 7/9. Only two nights cross midnight. |
| Reserve signs | Repeat one vector under different labels | Data 6/9. Pairwise masks fail at small size. |
| Sounding Line | Enlarge bar widths by 14% with correct numbers | Data 9/12. The screen geometry disagrees. |
| Relay Room | Reverse polyline points and preserve metadata | Function 12/15. Endpoints now connect in reverse. |
| The Shortlist | Ignore step-free eligibility in selection | Data 6/9. One case loses the decision, comparison and action. |
| Last ferry | Allow a full boat through an occupied pickup | Function 15/18, data 3/9, access 9/12. One state error propagates through later moves. |
| Pocket press | Freeze the visible proof during edits | Function 15/18. Quantities and slot labels still update. |
| Turned forms | Reverse the hidden bottom cap | Data 9/12. The directed mesh ceases to close. |
| Repeat mill | Change the seed counter without the pattern | Function 9/15 and data 9/12. Screens and replay diverge. |
| Seed ledger | Remove live feedback semantics | Access 12/15. A static screenshot can look unchanged. |

## A positive control

The [second poster](../examples/alternate/afterlight/index.html) uses a central rosette of carved leaves, serif lettering and information on both sides of the image. The [first](../examples/reference/afterlight/index.html) uses nested arches, a bold sans serif and a split layout. Both must pass the same 36 observations. The smoke test imports the second via the participant CLI, requires full credit and checks that each initial capture differs from the first poster. Image dissimilarity earns no points. This one pair illustrates some latitude within the contract. It does not establish the false rejection rate for other designs.

## Interpretation

A targeted intervention can affect several dependent checks. Forty-four losses do not constitute 44 independent defects. These examples exercise selected failure modes. They provide no estimate of sensitivity or specificity on unknown submissions. In particular, passing every deterministic observation leaves craft, usefulness and originality unmeasured.

Use the gallery’s control log to inspect both captures and the check IDs for each case. Inspect the raw control report under `controls/<task>.json` when a result looks surprising. Changed input seeds may alter which cases expose a defect.
