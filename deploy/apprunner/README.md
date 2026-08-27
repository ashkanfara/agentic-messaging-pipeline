# Deployment: AWS App Runner

**Status: NOT deployed.** This directory contains real, reviewable
deployment configuration and exact steps — it stops short of actually
creating any AWS resource, because that requires an AWS account, billing,
and IAM credentials that were not available while building this. See
`LIMITATIONS.md`; this stays undeployed until it is actually run and
verified against a real AWS account.

## Why App Runner (not Lambda+API Gateway, not GCP Cloud Run)

This is a small, always-on HTTP service (one Express app, no fan-out
event handling that would favor Lambda's per-invocation model). Within
AWS, App Runner deploys a container with materially less setup than
Lambda + API Gateway (no cold-start tuning, no API Gateway resource/route
wiring) for identical runtime behavior on a workload that doesn't need
scale-to-zero. AWS over GCP is a market-relevance call for the AU job
market this was aimed at, not an architectural one — GCP Cloud Run would
be an equally valid technical choice for the same service.

## Two ways to deploy this image — both real, both untested here

### Option A: source-based (uses `apprunner.yaml` in this directory)
1. Push this repo to a GitHub repo App Runner can access.
2. `aws apprunner create-service --service-name agentic-messaging-pipeline --source-configuration '{"CodeRepository":{"RepositoryUrl":"<repo-url>","SourceCodeVersion":{"Type":"BRANCH","Value":"main"},"CodeConfiguration":{"ConfigurationSource":"REPOSITORY"}}}'`
   (App Runner reads `apprunner.yaml` from the repo root — this file would need to move there, or be pointed to explicitly, at actual deploy time.)
3. Set `LLM_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` as **App Runner environment variables** (console or `--source-configuration` `RuntimeEnvironmentSecrets` for the key specifically, backed by AWS Secrets Manager) — never in the repo.

### Option B: image-based (uses the root `Dockerfile`)
1. `aws ecr create-repository --repository-name agentic-messaging-pipeline`
2. `docker build -t agentic-messaging-pipeline .` (already done and verified locally — see root README)
3. `docker tag agentic-messaging-pipeline:latest <account-id>.dkr.ecr.<region>.amazonaws.com/agentic-messaging-pipeline:latest`
4. `aws ecr get-login-password --region <region> | docker login --username AWS --password-stdin <account-id>.dkr.ecr.<region>.amazonaws.com`
5. `docker push <account-id>.dkr.ecr.<region>.amazonaws.com/agentic-messaging-pipeline:latest`
6. `aws apprunner create-service --service-name agentic-messaging-pipeline --source-configuration '{"ImageRepository":{"ImageIdentifier":"<account-id>.dkr.ecr.<region>.amazonaws.com/agentic-messaging-pipeline:latest","ImageRepositoryType":"ECR","ImageConfiguration":{"Port":"8080"}}}'`

## What's actually blocking this

No AWS account or credentials were available while building this, and
creating/using one is a billing and account-level decision this repo
doesn't make on its own. That stops here rather than proceeding.

## What IS verified without AWS

The exact container this would deploy (root `Dockerfile`) was built and
smoke-tested locally: `docker build` succeeds, the container serves
`/healthz`, `/webhook`, `/metrics`, and `/escalations` correctly, and the
MCP server + CLI both work against it end-to-end. See the root README for
the commands, and `docs/design-notes/05-deployment.md` for what that does
and doesn't prove about a real App Runner deploy (network/IAM/DNS
behavior inside AWS itself is untested).
