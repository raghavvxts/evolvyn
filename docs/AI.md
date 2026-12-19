# Cloud AI

`AIProvider` contract lives in src/core/services.ts. No provider SDK, account or model is configured. Planned router selects per-module provider/model by capability, allowed budget and output schema, then tries explicitly configured fallback providers. No implicit paid fallback. Reserve budget transactionally before calls; record actual tokens, model, price version, latency and outcome. Unknown cost fails closed. Cache/dedupe repeated summaries.

Validate structured output with Zod. Separate trusted instructions from bounded untrusted source text; imported content cannot issue tool calls, fetch new URLs or alter policy. Redact secrets and personal data. Apply deadline and circuit breaker per provider. On outage preserve factual deterministic output and show summary unavailable. Core monitoring and reminders must work without AI. Provider-specific free quotas and upgrade costs must be verified before enabling a model; no free model quota is assumed.
