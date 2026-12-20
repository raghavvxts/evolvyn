# Shared intelligence services and event flows

Status: proposed shared boundaries. Existing code remains the modular monolith; a description/interface is not an operational engine. Implement vertical slices rather than ten empty service directories.

| Service                | Current implementation                                    | Proposed responsibility                                                                           |
| ---------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Discovery              | None                                                      | Normalized source records, incremental cursors, attribution, timestamps, dedupe and source limits |
| Integration registry   | Minimal fetch interface                                   | Provider metadata, capabilities, auth/scopes/secret references, quotas, health and setup state    |
| Cloud AI orchestration | AIProvider/request/result interface                       | Task/module routing, fallback, schemas, deadlines, metering, reservations and no paid surprise    |
| Personal Context       | Manual approved memory/preferences APIs + RLS             | Approved profile/preferences, development memory, exclusions, consent and retrieval               |
| Scoring/ranking        | None                                                      | Domain-specific versioned scoring profiles, evidence and explanations; subjective labels          |
| Evidence/verification  | Manual provenance/skill evidence + scope/freshness guards | Shared provenance/freshness/conflicts, domain-specific statuses, ownership-safe evidence links    |
| Workflow               | None                                                      | Validated transitions, approval requirements and audit, reusing jobs for async work               |
| Notifications          | Interface + event/delivery tables                         | One website alert and independently tracked Telegram/email policy/delivery/digests                |
| Scheduler/jobs         | Implemented, locally tested                               | Recurring/manual triggers, snapshots, leases, retries, idempotency, history and dead letters      |
| Analytics/reports      | None                                                      | Reports from stored facts/assessment outcomes/execution history, explicit coverage/unknowns       |

Discovery has no arbitrary web-fetch entitlement. Each adapter verifies terms/API availability, authentication and quotas before activation. Integration health must distinguish registered, not-configured, disabled, degraded and operational. Store credentials in managed secrets; metadata/health must never expose tokens. Shared GitHub service handles both public discovery and authorized owned repositories under distinct scopes.

Scoring profiles differ for jobs, internships, technology importance, project feasibility, paper relevance, coupon value, price offers and learning priorities. Store version, evidence inputs, missing signals and explanation. A subjective AI score is an opinion, not a calibrated probability. No AI result can upgrade memory or authorize an external action by itself.

Evidence statuses are domain-specific: official issuer report, reported/unverified/rumored IPO claim, published/tested coupon, observed price, self-reported/demonstrated skill. Do not flatten them into a universal verified=true flag. Keep original URL, source event/published timestamp, retrieved timestamp, confidence basis, expiry and conflicting reports. Retrieval success proves neither correctness nor eligibility.

## Proposed cross-system event contract

A durable domain event needs ID, owner, type/version, occurred/recorded timestamps, producing job/module/system, correlation/causation IDs, dedupe key, evidence references and a validated minimal payload. Tenant identity comes from the producing service, never from imported source text. Event types and allowed consumers are registered explicitly; no arbitrary tool/action execution from payloads.

Commit domain results, event outbox and any alert creation atomically under the current job lease. Each consumer records a receipt unique by owner/event/consumer/version and enqueues existing durable jobs with stable effect identities. On retry, one consumer cannot repeat another's completed work. Bound fan-out/depth and handle missing/disabled domains without notification storms or cycles. Recheck system/module enablement and consent before applying delayed results.

notification_events remains the user-facing notification center, with existing per-channel deliveries. Domain events are distinct coordination records, because many events should never notify. One connected workflow has a stable alert aggregation key and evidence links; consumers enrich the shared alert/digest instead of each sending a message. Immediate deadline/security exceptions are explicit policy, not a bypass of user preferences. Workflow transitions that apply, purchase, publish, modify repos or deploy require their relevant explicit approval; discovery only proposes.

## Incremental examples (target behavior, not working flows)

| Trigger                      | Shared processing and domain consumers                                                                                                            | Consolidated output                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| New framework                | Discovery/evidence + explainable relevance; Growth proposes pathway, Career estimates demand from sourced jobs, Innovation drafts validated brief | One digest/alert with linked evidence and optional user-approved actions     |
| Internship skill gap         | Career matches eligibility/deadline; Context compares demonstrated skills; Growth proposes focused exercises                                      | One opportunity item + deadline + learning gap, not three alerts             |
| Paper                        | Evidence/AI summary; Growth prerequisites, Innovation related repositories/reproduction plan                                                      | One research brief; project/task created only under configured user approval |
| Vulnerable dependency        | Operations matches verified advisory to owned dependency/exposure; workflow tracks incident                                                       | One security incident/alert; remediation verified after approved change      |
| Discount                     | Finance checks source/eligibility/final price/expiry; ranking explains value                                                                      | One qualified offer; no checkout/purchase or fabricated savings              |
| Completed project/assessment | Owned artifact + approved outcome; Context stores learning record; Growth reassesses scoped skill evidence                                        | Updated memory and next-step explanation, optionally weekly growth review    |

## First contracts and tests to implement

Begin with evidence/context and deterministic policy tests. Then implement one leased result→domain event→single alert transaction and consumer receipt, using current jobs; add a single manual-assessment→memory→recommendation flow. Verify ownership at each boundary, invalid payload rejection, retry idempotency, lost-lease rollback, disabled consumers, consent revocation, bounded fan-out and notification aggregation. Do not wire every example or scrape every source simultaneously.

Analytics reads canonical records and approved outcomes, not generated praise or browsing counts. Account for missing data, distinguish learning activity from capability and potential from realized savings. Recommendations/reports must remain available in factual form during AI/provider outages.

## Current implementation update

Personal Context now implements manual approved records, owner preference controls, evidence-backed user skill claims, correction/export/delete and consent/epoch fencing. A shared evidence schema/relation supports this slice only; generic discovery/source verification is not implemented. Current skill-profile readiness is deterministic evidence freshness, not an AI ranking or recommendation engine. Profile deletion invalidates live claims/links; no caches/import jobs exist. Ten-service target table above remains an architectural inventory; these two manual foundations are the first delivered vertical slice.

## Event/outbox implementation update

Operational finding/v1 -> notification-center/v1 now has real lease-fenced producer and consumer transactions, durable retries, owner history and channel outbox. Source-scoped delivery prevents cross-module channel leakage; state machine/RLS tests execute actual SQL. This implements one explicit consumer, not the generic cross-system learning/application/remediation examples above. Events are data, never arbitrary actions. Global digest/policy/linking backend now extends this slice; no memory-derived event lifecycle, real source/provider adapters or external side effects are activated. See EVENTS-OUTBOX.md.
