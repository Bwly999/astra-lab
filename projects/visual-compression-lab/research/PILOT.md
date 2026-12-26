# Pilot decision

Run `npm ci --ignore-scripts && npm run pilot`. Each candidate is JSON-decoded and
compared to hand-entered coordinates, then rendered as an SVG string. Entries
are estimated o200k_base tokens using js-tiktoken 1.0.21. A dash means unsupported.

| Task | Object | Tuple | Bar preset | Composable | Hybrid |
|---|---:|---:|---:|---:|---:|
| Regular |99|53|9|16|11|
| Local exception |125|66|—|31|33|
| Two groups |187|101|—|49|51|
| Irregular triangle |101|51|—|51|53|
| All four |512|271|—|147|148|

Choose composition with a literal escape. The one-token margin over tagged hybrid
is too small to imply robust superiority. Keep preset reuse as a serious control.
It wins on its support. At the other extreme a one-off illustration may have no
structure to exploit. Include a stronger, inferred-repetition control in the main
test. Test an alternative source notation too, to separate savings from eliminating
punctuation and savings from moving responsibility to the compiler.

The pilot checks feasibility, not aesthetics. Its 160 × 75 symbols have no
typography contract. Four tasks cannot establish generalization. The compiler and
measurements below this checkpoint are separate implementations.
