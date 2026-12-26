# Working examples

Each directory under [reference](reference) contains one original standalone HTML artifact. Open its `index.html` from disk to view the primary fixture or use `python -m astra demo --task ferry -o out/ferry` to run all three cases. No network calls, external fonts or assets are needed to view the examples.

The [controls](controls) are data recipes for targeted, temporary edits. The evaluator modifies an in-memory copy of the checked source. The reference files stay unchanged. Every recipe names an expected measurement that should decline. No example here is an evaluated external model answer.

For one reproducible trace, run the following at the repository root.

~~~sh
python -m astra demo --task tide --controls -o out/chart
python -m astra audit out/chart/report.json
~~~

Open `out/chart/index.html` and expand the control log. Both versions print the same observations. The altered bars extend too far, which violates `geometry` at each viewport. The [full calibration](../docs/controls.md) covers nine other interventions.

## Two ways to answer one brief

The [Press Garden poster](alternate/afterlight/index.html) is a second original solution to [After Light](../astra/tasks/afterlight/task.json). Compare its arrangement and fern rosette with the [Night Press poster](reference/afterlight/index.html). The same acceptance tests run on both.

To evaluate the alternate through the normal submission interface, use these commands from a trusted checkout.

~~~sh
python -m astra prepare out/alternate --task afterlight
cp examples/alternate/afterlight/index.html out/alternate/afterlight/
python -m astra inspect out/alternate
python -m astra evaluate out/alternate --trusted-local --strict -o out/alternate-report
python -m astra audit out/alternate-report/report.json
~~~

This replay uses the example as an unattributed submission. Keep it separate from actual model trials. Each poster remains eligible for an independent craft, usefulness and originality assessment.

For a clean model experiment, provide only the output of `python -m astra prepare` to the generator. Keep this directory, the evaluator and previous results outside the participant context.
