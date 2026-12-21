# Personal development memory

Status: manual memory/evidence/skill-claim persistence, preferences, inspect/correct/export/delete controls and PostgreSQL RLS tests are implemented. Schema and native-role isolation now also verified in a disposable cloud project; no production runtime, automated imports, recommendations or external skill verification yet. This is distinct from AGENTS.md/HANDOFF.md (developer continuity) and chat history (conversation logs).

## Purpose and ownership

Remember what the user learned, struggled with, built/completed, explored, demonstrated, pursued and wants next. Personal Context owns approved records/retrieval/consent; Growth owns skill interpretation, assessments and learning paths. Career, Innovation, Operations and Productivity contribute linked evidence through the same services. Website, Telegram and email never maintain separate profiles.

Start relational in Supabase with explicit ownership, meaningful timestamps and user-visible provenance; no memory SaaS, local inference, vector service or extra paid infrastructure. Embeddings are optional only after an actual retrieval need and deletion/cost evaluation.

## Separate exposure from capability

Maintain independent learning-activity and skill-evidence dimensions. Reading an article, saving a repository, watching a lesson or exploring docs records exposure/interest only. Guided practice records assisted work. A practical exercise, assessed independent task or attributable project contribution may support a skill claim within the demonstrated scope; it never implies expertise across an entire technology.

Each proficiency claim identifies skill/scope, claimed versus evidenced level, assessment/rubric/version, evidence references, assessor (user/human/automated), assistance/conditions, demonstrated_at, last_assessed_at, review_due_at, confidence/explanation and conflicts/retractions. No arbitrary aggregate score is presented as an objective measurement. A user-reported proficiency claim stays self-reported until evidence is assessed. A GitHub commit alone shows an artifact, not independent competence; account attribution and assisted/generated work need explicit treatment.

Do not model exposure→practice→mastery as an automatic progression. A copied tutorial, course completion, page view, AI-generated explanation or repository star cannot upgrade demonstrated proficiency. Evidence can support one narrow topic while leaving prerequisites unknown. Missing evidence means unknown, not incapable. Stale evidence prompts a focused optional reassessment, not automatic regression or repeated beginner lessons.

## Logical records and implementation scope

- Approved development records: learning outcomes, difficulties/misconceptions, explored technologies, project milestones/completions, pursued opportunities and future goals. Retain event time, observed/retrieved time, origin, approval and correction/retraction state.
- Skill claims and assessment results: explicit scope/level/evidence, assessor/rubric, recency and uncertainty. Persist actual item results; do not invent assessment scores.
- Shared evidence items and ownership-safe links to concrete domain records: artifact/source URL, source type, timestamps, supporting excerpt/reference, freshness, domain verification state, confidence and conflicting evidence. Validate URLs before any future fetch.
- Versioned preferences and consent: collection/use settings, exclusions, goals, career/shopping preferences, revision/difficulty controls and notification rules.

The first migration adds five small relations: personal_preferences, personal_evidence, personal_memory_records, personal_memory_evidence and personal_skill_claims. Composite owner foreign keys enforce link ownership; personal_skill_profile is an invoker-security view that checks current readiness on reads. Other domain project/application tables are still pending, so manual notes are not presented as canonical imported projects/applications. Future integrations must reference their canonical records rather than copy full histories. Avoid duplicating projects/opportunities as full memory copies: reference canonical records and retain only approved learning conclusions. Do not use a generic text entity_id to bypass same-owner FK constraints. No one-table-per-feature explosion and no universal JSON dump of private history.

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

## Implemented controls and guarantees

Routes are documented in MEMORY-API.md. New collection is off by default; authenticated users explicitly enable it in versioned preferences. Personalization is separately opt-in and is automatically disabled on collection revocation; no personalization engine exists yet. Retained records remain inspectable, correctable, exportable and deletable while collection is off. New records require collection consent and every write requires approved:true.

Evidence has reading/guided_practice/independent_work/assessment/project_artifact kind; none/guided/ai_assisted assistance; active/disputed/retracted state; scope, source URL, observation/expiry and a fixed user_reported verification label. URLs are normalized HTTPS without credentials and are never fetched by this slice. Scope/skill must match exactly; no semantic expansion or automatic skills are derived from a reading record.

A demonstrated claim requires independent active evidence (not reading or guided practice), assistance:none, matching skill/scope, a passed user assessment with rubric/version, assessment time and a future review date. Current/future or expired evidence cannot support promotion. Claims remain assessor:user, not independently certified. Confidence is a user-supplied qualitative judgment, not an objective probability. Self-report is always separate. The profile view reports demonstrated_by_user, self_reported or needs_reassessment as evidence/review dates age; it does not erase historical proficiency or recommend beginner lessons automatically.

Correction replaces the current item under expectedVersion; old private bodies are not retained. Updating evidence removes all linked skill claims (even if only notes changed) so a corrected artifact cannot silently support an old assessment. Evidence deletion cascades skill claims and record links; deleting a memory record removes its links but preserves reusable evidence. Standalone authored notes are not automatically rewritten when evidence is removed; delete those notes or use the complete erase control when desired.

All mutations require expectedEpoch in addition to record version, except preference updates which use expectedVersion and advance the epoch themselves. Writes lock one owner profile; every correction, deletion, preference/consent change or memory write advances the epoch. Old request/job payloads fail after deletion/revocation, including after consent is re-enabled. The existing service-role dispatcher has neither grants nor an ingestion function to write this memory; no automatic import job is registered. Future ingestion must explicitly add current-consent/epoch checks, never bypass these controls through admin table writes.

DELETE /memory atomically erases the owner's records, evidence, claims and links, disables both memory settings and preserves career/shopping choices. DELETE /preferences resets career/shopping to supplied defaults and revokes consent; it deliberately does not erase retained memory. Minimal user/version/epoch/time control metadata persists to prevent replay. Audit records contain action and record IDs only, never old text, URLs or assessment content. There are no cached profiles, embeddings or recommendation jobs to purge yet. Production backup retention remains a provider/setup responsibility; deleting live rows cannot erase copies a user already exported or provider backups.

Export is a bounded JSON page per collection, including preferences, not an unbounded one-request archive. Carry the first page's epoch across all pages/collections; a changed profile returns 409 and requires restart. The page transaction uses the same owner lock as mutations. There is no file written to local disk or cloud object storage. Local tests are in-memory fixtures only.

Executed SQL/RLS tests cover reading/assistance/dispute/expiry/scope guards, user-attested assessment, stale readiness, correction and cascade invalidation, consent/replay fencing, complete erase isolation, coherent pagination, per-table/view RLS and function grants. Schema tests cover defaults, input validation, safe URLs and required approval. HTTP smoke tests verify new-route authentication and Origin enforcement. Live Supabase, hosted concurrent sessions, backup deletion, imported evidence and recommendation behavior remain unverified/unimplemented as applicable.

Export evaluatedAt is the database transaction time for that page. Epoch consistency protects stored facts; time-based skill readiness is evaluated per page and can age without a content mutation. Demonstration additionally requires descriptive evidence notes (at least 10 non-padding characters); project_artifact evidence needs its source URL. These are user-supplied artifacts/assessments, not external certification.

## Hosted domain concurrency checkpoint — 2026-12-21

Event-consumer consolidation/lease replacement, digest exclusive claims/policy revocation, and personal-memory correction/erase races passed on the disposable Mumbai project with independent CLI backends. See [HOSTED-DOMAIN-RACES.md](HOSTED-DOMAIN-RACES.md) for exact evidence, cleanup fix and coverage limits. No migrations, provider activation or UI changes.
