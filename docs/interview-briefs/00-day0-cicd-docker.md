# Interview brief: CI/CD + Docker

**What was built:** a GitHub Actions workflow (`.github/workflows/ci.yml`)
that installs dependencies, runs all 41 tests, runs both evaluation modes,
uploads the results as a build artifact, and separately builds the Docker
image — on every push and PR. A `Dockerfile` that installs only production
dependencies, copies `src/`, `eval/`, and `scripts/`, and runs the server
with `LLM_PROVIDER=mock` by default.

**Why:** this is close to free (a few hours) and is the single
highest-credibility signal per hour of any item in the plan — it's the
difference between "here's some code" and "here's code that's continuously
verified to actually work." It's also the foundation the App Runner
deployment (stage 5) builds on: the same image built and tested in CI is
the one that would ship.

**Architecture:** two CI jobs — `test` (install → unit tests → both eval
runs → compare → upload artifacts) and `docker-build` (depends on `test`
passing, then builds the image). Splitting them means a broken test run
fails fast without wasting a Docker build.

**Alternatives considered:** GitLab CI / CircleCI — rejected only because
GitHub is where the portfolio repo lives and Actions needs zero extra
account setup. A multi-stage Dockerfile (separate build/run stages) was
considered and rejected as unnecessary — there's no compile step (plain
JS), so a single stage installing prod deps is already minimal.

**Failure modes:** CI would fail loudly (not silently) if a dependency
version drifts and breaks `npm install`, or if a test becomes flaky
(none currently are — the eval harness uses a fixed synthetic clock,
not `Date.now()`, specifically so this doesn't happen). Docker build could
fail if `package-lock.json` and `package.json` drift — not currently
possible since `npm install` was always run through the actual package.json
in this repo.

**How it was tested:** ran `npm test`, `npm run eval:baseline`,
`npm run eval:post-rag`, `npm run eval:compare` locally — all passing.
Built and ran the Docker image locally (`docker build`, `docker run`),
verified `/healthz`, `/webhook`, `/metrics`, `/escalations` all respond
correctly from inside the container. The GitHub Actions workflow itself has
NOT been run by an actual GitHub Actions runner yet — that only happens on
first push, which has not occurred (no publication overnight per the
approved plan).

**What you should be able to explain/demonstrate yourself:** why guardrails
run before the LLM call in the pipeline this CI tests; how to read a failed
GitHub Actions run and figure out which of the four steps failed; the
difference between `npm install` and `npm ci` (this repo doesn't use `npm
ci` — worth being able to say why, or to switch to it, if asked); why the
Docker image defaults to the mock provider rather than requiring a real key
to even build.
