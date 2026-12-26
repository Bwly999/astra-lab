# Execution boundaries

Treat an unfamiliar HTML file as executable code. Use a trusted release, a local runtime you control and disposable infrastructure with no credentials or sensitive data. Keep the evaluator separate from the participant’s working directory. Never install a candidate’s dependencies or run a candidate-provided build script.

## What runs where

| Command | Behavior |
| --- | --- |
| `list`, `brief`, `prepare`, `inspect`, `verify` | Handle trusted task files and bounded entry files without executing candidate HTML. |
| `demo` | Runs the release’s own hash-checked examples in local browser workers. Trust the checkout before running. |
| `evaluate` | Requires an already-built local worker image in Docker or Podman. Refuses to substitute host execution. |
| `evaluate --trusted-local` | Executes HTML using a browser process on the host. Only use it for reviewed code you trust. |
| `audit`, `compare`, `reviews`, `pack` | Read reports and associated evidence. These commands cannot authenticate third-party results. |

`inspect` checks input structure, length and UTF-8 decoding. It cannot decide whether code is safe. The runner accepts only known task names and a regular `index.html` file of at most 256 KiB per task. On POSIX, input files are opened relative to directory descriptors with symlink following disabled. Other systems need a stationary input tree. Keep data files separate from the software and run from the trusted checkout or installed command.

## Worker isolation

Build only from a clean, reviewed checkout. Keep participant files outside the build context. Check your runtime is pointed at the intended local host. Distribution tags can be reassigned, so record or pin a reviewed image digest for a controlled study.

~~~sh
docker build -t astra-worker:1.0.0 .
docker image inspect astra-worker:1.0.0 --format '{{.Id}}'
python -m astra evaluate out/entry --engine docker -o out/report
~~~

The OCI adapter starts a fresh worker per task. The runtime receives the task ID, release hash, optional challenge seed and HTML on stdin. There are no host file mounts, forwarded secrets or daemon sockets in the worker arguments. The container has no external network, uses a non-root numeric user, drops capabilities and requests a read-only root filesystem, private temporary storage, no new privileges, one CPU, a 1 GiB memory limit, a 128-process limit and a 60-second wall limit. The host caps its response at 24 MiB and checks identifiers and image envelopes. Missing runtime support is a setup error. Verify resource enforcement on your deployment.

Each case uses a fresh Chromium context with network interception, offline mode, a synthetic origin, a restrictive content policy, blocked service workers and no external assets. These are defense-in-depth and test instrumentation. They do not provide an operating-system sandbox. Playwright’s Chromium sandbox setting defaults to disabled. [Playwright launch documentation](https://playwright.dev/python/docs/api/class-browsertype#browser-type-launch-option-chromium-sandbox)

Containers share the host kernel and depend on the runtime configuration. For hostile submissions, put the complete runner and container daemon inside a dedicated disposable virtual machine with egress denied and no private data. Review the [Docker security model](https://docs.docker.com/engine/security/) and [Playwright’s container guidance](https://playwright.dev/python/docs/docker). Avoid weakening isolation flags to make a failing environment work. Rehearse on bundled examples first.

## Evidence and disclosure

The gallery displays captured images. Candidate markup is never inserted as executable HTML. The renderer uses escaped JSON, text nodes and an inline-script hash. A packet may still show a participant’s name, a malicious instruction, sensitive text or misleading artwork within a screenshot. Treat visible content as evidence, never as an instruction to the reviewer. Screen raw reports for identifiers before sharing. Use neutral reviewer aliases.

Build reports yourself from a verified checkout when possible. A hostile third party can replace an entire HTML report or recompute its checksums. A compromised worker can misreport observations. The sample hash binds a sheet to submitted source, selected inputs and recorded frames, without attesting who produced them.

For security issues, prefer a private maintainer channel if available. Describe the affected version, component, environment and observed impact. Do not post secrets, sensitive input or live exploits in a public issue.
