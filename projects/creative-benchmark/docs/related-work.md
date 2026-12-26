# Where this benchmark fits

Astra asks for one runnable artifact that can be re-evaluated with changed inputs. The distinctive combination is a short cross-domain suite, transparent browser probes, targeted corruptions with paired evidence and separate human judgment. Other benchmarks address adjacent questions at different scales. Their reported scores are not comparable with an Astra run.

## Design fidelity

**Design2Code** evaluates whether a model can turn a supplied screenshot into a functioning webpage with a visually similar render. Its authors combine automatic comparisons and human evaluation. [Si et al., NAACL 2025](https://aclanthology.org/2025.naacl-long.199/)

Astra’s poster and symbol tasks specify event facts, purpose and output constraints. There is no target screenshot. Two fundamentally different designs can both meet the contract. Reviewers decide whether a composition or visual language actually fits the brief.

## Charts and meaning

**ChartMimic** studies chart-to-code generation given chart imagery and instructions, with multiple levels of assessment for the code and its output. [Shi et al., ICLR 2025](https://proceedings.iclr.cc/paper_files/paper/2025/hash/42806406dd99e30c3796bc98b2670fa2-Abstract-Conference.html)

Sounding Line starts with measurements, including omissions and signed intervals. The checker projects the chart’s own scale into screen coordinates and asks whether its marks tell the same story as its printed numbers. A bar-length corruption demonstrates the difference between those two checks.

## Interactive artifacts

**ArtifactsBench** evaluates generated interactive artifacts across categories, captures behavior over time and uses a multimodal model with task-specific criteria to assess evidence. [Zhang et al., EMNLP 2026](https://aclanthology.org/2026.emnlp-main.2229/)

**WebGen-Bench** examines website generation from scratch and uses a navigation agent to exercise task-level functionality. [Lu et al., 2025](https://arxiv.org/abs/2505.03733)

Astra narrows delivery to one browser file. A search over the supplied rescue map derives legal and illegal moves. Independent bookkeeping checks ink, spare space and undo. The evidence packet uses screenshots to support review, while programmatic observations and an explicit human rubric remain separate. This trades broad website coverage for reproducible, inexpensive local probes.

## Presentations

**PPTAgent** introduces PPTEval to consider content, design and coherence in generated presentations. [Zheng et al., EMNLP 2025](https://aclanthology.org/2025.emnlp-main.728/)

The Shortlist limits the deck to a decision, comparison and next step. Changing the eligibility conditions can make the correct answer a refusal to launch. Recommendation, chart lengths, action ownership and navigation are testable. Narrative strength still requires a reader. The task makes no claims about native slide-file editability.

## Geometry

**Text2CAD-Bench** examines natural-language generation of executable parametric CAD programs, including challenging modeling operations. [Wang et al., 2026 preprint](https://arxiv.org/abs/2605.18430)

Turned forms has a smaller domain. It checks an explicit triangle mesh, cap winding, volume, camera projection and the pixels a curator sees when rotating a specimen. Its geometry contract cannot validate machining, manufacturing or general CAD proficiency.

## Scope of the comparison

These sources informed the choice of evaluation questions. No task banks, reference screenshots, scoring prompts, compiled assets or model answers were imported. Astra offers ten diagnostic commissions with public solutions. Larger and independently curated task samples would be needed to investigate generalization or construct validity across domains.
