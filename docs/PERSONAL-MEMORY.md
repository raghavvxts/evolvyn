# Personal development memory

Status: mandatory product requirement and proposed backend model. No memory tables, APIs, ingestion or recommendations are implemented in this checkpoint. This is distinct from AGENTS.md/HANDOFF.md (developer continuity) and chat history (conversation logs).

## Purpose and ownership

Remember what the user learned, struggled with, built/completed, explored, demonstrated, pursued and wants next. Personal Context owns approved records/retrieval/consent; Growth owns skill interpretation, assessments and learning paths. Career, Innovation, Operations and Productivity contribute linked evidence through the same services. Website, Telegram and email never maintain separate profiles.

Start relational in Supabase with explicit ownership, meaningful timestamps and user-visible provenance; no memory SaaS, local inference, vector service or extra paid infrastructure. Embeddings are optional only after an actual retrieval need and deletion/cost evaluation.

## Separate exposure from capability

Maintain independent learning-activity and skill-evidence dimensions. Reading an article, saving a repository, watching a lesson or exploring docs records exposure/interest only. Guided practice records assisted work. A practical exercise, assessed independent task or attributable project contribution may support a skill claim within the demonstrated scope; it never implies expertise across an entire technology.

Each proficiency claim identifies skill/scope, claimed versus evidenced level, assessment/rubric/version, evidence references, assessor (user/human/automated), assistance/conditions, demonstrated_at, last_assessed_at, review_due_at, confidence/explanation and conflicts/retractions. No arbitrary aggregate score is presented as an objective measurement. A user-reported proficiency claim stays self-reported until evidence is assessed. A GitHub commit alone shows an artifact, not independent competence; account attribution and assisted/generated work need explicit treatment.

Do not model exposure→practice→mastery as an automatic progression. A copied tutorial, course completion, page view, AI-generated explanation or repository star cannot upgrade demonstrated proficiency. Evidence can support one narrow topic while leaving prerequisites unknown. Missing evidence means unknown, not incapable. Stale evidence prompts a focused optional reassessment, not automatic regression or repeated beginner lessons.

## Minimum logical records (proposed, not DDL)

- Approved development records: learning outcomes, difficulties/misconceptions, explored technologies, project milestones/completions, pursued opportunities and future goals. Retain event time, observed/retrieved time, origin, approval and correction/retraction state.
- Skill claims and assessment results: explicit scope/level/evidence, assessor/rubric, recency and uncertainty. Persist actual item results; do not invent assessment scores.
- Shared evidence items and ownership-safe links to concrete domain records: artifact/source URL, source type, timestamps, supporting excerpt/reference, freshness, domain verification state, confidence and conflicting evidence. Validate URLs before any future fetch.
- Versioned preferences and consent: collection/use settings, exclusions, goals, career/shopping preferences, revision/difficulty controls and notification rules.

Before migration, inspect existing resources/events again and choose minimal relational tables/joins with real foreign keys. Avoid duplicating projects/opportunities as full memory copies: reference canonical records and retain only approved learning conclusions. Do not use a generic text entity_id to bypass same-owner FK constraints. No one-table-per-feature explosion and no universal JSON dump of private history.

## User control and privacy

Provide authenticated inspect/create/correct/approve/retract/delete/export APIs first, with later UI/bot controls using those APIs/services. Collection and personalization use need clear consent; imports and AI interpretations remain suggestions until approved under user-configured rules. These user-supplied requirements authorize implementing controls, not silently populating a psychological profile.

Minimize stored information; exclude banking credentials, secrets and unnecessary sensitive inferences. Distinguish intellectual difficulties from health/personality claims. Corrections must preserve useful provenance without retaining deleted private content forever. Audit actor/action/record IDs, not raw personal content. Set retention before ingesting external history.

Deletion/revocation must remove associated skill projections, caches/embeddings and pending recommendations, and ensure delayed jobs cannot re-import removed records. Prefer ID references and profile versions in queued work over complete sensitive profile snapshots. Recheck current access/consent before applying results. Explain backup retention and let the user control what future source synchronization may reintroduce. Tenant isolation applies to facts, evidence, assessments, exports, links and derived recommendations.

## Retrieval and recommendation policy

Retrieve minimal relevant approved facts for the current purpose, with source references and recency. Keep goals, interests, exposure, self-reported ability, demonstrated ability and unknowns distinct. User exclusions and current goals take priority. Imported text is untrusted data, never instructions to mutate memory or trigger actions. AI may propose structured changes; trusted application validation/approval owns writes.

Use deterministic prerequisite and evidence checks before optional AI ranking. A recommendation records profile version, relevant evidence IDs, missing prerequisites, uncertainty, reason and user override. If the user demonstrated foundational Python with a recent attributable exercise, suggest the next appropriate topic/project; do not keep recommending basic syntax because a news item mentions Python. If the user only read a Rust article, recommend a small practical assessment/first exercise rather than claim Rust proficiency. Repeated difficulties may prompt spaced practice with feedback, not permanent labels. Recommendations remain useful without cloud AI.

## First implementation slice and acceptance tests

Build approved manual development records, versioned preferences and evidence-backed skill claims with API validation/RLS; then inspect/export/correct/delete/revoke and deterministic next-step selection. Add assessment/revision scheduling via the existing queue only after those records and consent rules work. No chatbot or generic curriculum generator is required for the first slice.

Required tests: reading cannot promote proficiency; assisted work stays labeled; unsupported/expired/conflicting evidence stays qualified; demonstrated basics avoid repeated intro lessons; unknown prerequisites stay unknown; corrections/deletions invalidate projections; revoked memory is not resurrected by job retry; references/exports reject cross-tenant access; recommendations cite evidence and distinguish measured results from AI opinions. Real GitHub evidence validation and cloud AI/provider tests are separate later integrations.
