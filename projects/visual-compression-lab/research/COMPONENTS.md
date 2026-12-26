# Follow-up study plan · repeated structure across slides

This is **post hoc**. The single-page results and the ten-page research briefing
are already known. In the briefing, the three authored components together cost
2,189 estimated o200k tokens vs 2,215 fully inlined, yet took 42 more bytes.
That is the observation that prompted this follow-up. This plan is recorded before
writing the automatic component extractor. It is separate from the original freeze.

## Question

Can a compiler identify helpful reusable structures while charging each definition
and every parameter? Does the answer depend on the objective, the number of
occurrences, or the vocabulary already built into the decoder?

## Plan

1. Consider only Fold books with page-local tables. Start from fully inlined
   programs preserving fact bindings. Compare the normalized inline version,
   a manual version where available, and an inferred program. Strip comments from
   normalized code and use an explicit page separator including the first page.
   Report surface text overhead separately.
2. Group repeated AST subtrees by element structure, positional arity and option
   keys. Use equal fields as constants, differing fields as parameters, and reuse
   a parameter when its entire value column is the same. Include the full cost
   of each definition and every call in a whole-book objective. Use a deterministic
   greedy strategy. Do not claim optimality. Include the no-op choice. Do not infer
   causal links between independently editable table cells.
3. Run once with UTF-8 bytes and once with estimated o200k tokens as the objective.
   Inspect cross-metric cost. Recompile each chosen manuscript and assert exact
   equality of every visible mark and SVG, without relying on case identifiers or
   target-specific rules in the optimizer. Preserve editable, unbound data references.
4. Test the complete briefing, the 16 development pages, 12 holdouts and 3 reverse
   pages as separate books. These sets have all already been seen. Add 1, 2, 4, 8
   and 16 repeated instances of the D01 composition with changed data and copy.
   This is a scaling illustration with shared design, not an independent sample.
5. Report emitted strings, token and byte totals, selected rules and cases where
   abstraction did not help. A shorter program found after rendering is an offline
   coding opportunity. It cannot establish model learning, generation effort,
   generalization to other designers or reduced end-to-end latency.
