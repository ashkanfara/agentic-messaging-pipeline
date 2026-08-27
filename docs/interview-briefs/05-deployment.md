# Interview brief: deployment

**What was built:** a production-shaped `Dockerfile` (installs only prod
dependencies, non-root base image `node:20-slim`, defaults to
`LLM_PROVIDER=mock` so the image never requires a secret to build or run),
a `.dockerignore`, and `deploy/apprunner/` — a real `apprunner.yaml` plus a
README with the exact, correct CLI command sequences for both a
source-based and an image-based (ECR) App Runner deployment.

**Status: NOT deployed to AWS.** No AWS account/credentials exist in this
environment; creating or using one is a billing/account action explicitly
out of scope for unattended overnight work. This stopped at that boundary
rather than working around it.

**What WAS verified, for real, tonight:** `docker build` succeeds;
`docker run` starts the container; `/healthz`, `/webhook`, `/metrics`, and
`/escalations` all respond correctly from inside the running container;
the full escalation → CLI/MCP flow works against the containerized server,
not just the bare Node process. This is the exact artifact App Runner
Option B would push to ECR and run — proven to work locally, not proven to
work inside AWS's networking/IAM environment.

**Why AWS App Runner over the alternatives:** decided by job-market
relevance + implementation overhead, not prestige (this was an explicit
constraint from the planning phase). AWS appears more often than GCP
across the actual AU AI-Solutions job postings this positioning work was
based on. Within AWS, App Runner deploys a container with materially less
setup than Lambda + API Gateway (no per-invocation cold-start tuning, no
API Gateway route/resource wiring) for a service that's just a small,
always-on Express app with no event-driven fan-out that would favor
Lambda's model.

**Alternatives considered:** AWS Lambda + API Gateway (rejected — more
setup overhead for identical runtime behavior on a workload that doesn't
need per-request scaling to zero); GCP Cloud Run (rejected — lower
relevance to the specific job market this positioning targets, despite
being architecturally comparable to App Runner); a generic PaaS like
Render/Fly.io (rejected — doesn't close the "basic cloud platform
exposure" gap the same way a named, recognizable cloud provider does).

**Failure modes not yet tested:** IAM role/permission issues when App
Runner tries to pull from ECR; networking/DNS behavior once actually
deployed; how App Runner's health-check expectations interact with
`/healthz`; cold-start latency on the App Runner side specifically (local
Docker doesn't tell you this).

**How it was tested:** local Docker build + run + curl smoke tests, three
times across this build (initial routing/RAG, after adding escalation
routes, and the final full test pass) — each time confirmed against a
fresh container, not just re-checked in the shell history.

**What you should be able to explain/demonstrate yourself:** the exact
difference between the source-based and image-based App Runner deploy
paths in `deploy/apprunner/README.md`; why the Dockerfile defaults to the
mock provider; what specifically remains unverified about a real AWS
deployment versus what the local Docker testing already proves; the actual
reasoning for App Runner over Lambda/GCP, not just "we picked App Runner."
