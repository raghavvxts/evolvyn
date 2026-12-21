# Personal context API

Implemented server-only backend; no UI; persistence now also passed native-role checks in a disposable cloud project, with production runtime still unconfigured. All routes verify Supabase Auth getUser and use the user client. Every mutation requires the exact APP_URL Origin and application/json, with the shared 8 KiB body limit. Responses are private/no-store JSON. Inspect data is user-owned and user-approved; no external source is fetched.

## Routes

| Method | Route                          | Behavior                                                                               |
| ------ | ------------------------------ | -------------------------------------------------------------------------------------- |
| GET    | /api/v1/preferences            | Defaults or saved preferences, schemaVersion:1, version and epoch                      |
| PATCH  | /api/v1/preferences            | Merge a validated partial career/shopping/memory patch using expectedVersion           |
| DELETE | /api/v1/preferences            | Reset preferences/consent, preserving monotonic metadata and retained memory           |
| GET    | /api/v1/memory                 | Inspect preferences and collection/export manifest                                     |
| GET    | /api/v1/memory/:collection     | Paginated owner records/evidence/skills, preferences, epoch and nextCursor             |
| GET    | /api/v1/memory/:collection/:id | Inspect one owner item (404 for missing/other owner); records include evidence_ids     |
| PUT    | /api/v1/memory/:collection/:id | Create with expectedVersion:0 or correct an existing version; client chooses UUID      |
| DELETE | /api/v1/memory/:collection/:id | Delete matching version at current epoch                                               |
| GET    | /api/v1/memory/export          | JSON attachment page; collection=records/evidence/skills, limit, cursor, expectedEpoch |
| DELETE | /api/v1/memory                 | Full owner memory erase; expectedEpoch and confirm:DELETE_PERSONAL_MEMORY              |

collection is strictly records, evidence or skills. Changing an ID to another user's ID never authorizes access. Client-supplied owner IDs are rejected. Direct table mutations are denied, including for the existing service-role worker. Owner RPCs derive auth.uid(); public wrappers are invoker functions backed by explicitly granted private implementations.

## Preferences and concurrency

A new user's GET returns the exact career/shopping defaults in PRODUCT-SYSTEMS.md and version:0/epoch:0; memory.enabled and personalizationEnabled are false. Stored control metadata is created lazily on first mutation or paginated inspection/export. schemaVersion describes the API shape; version counts preference changes, and epoch counts every profile/content mutation. A memory content mutation does not change preference version.

Enable collection explicitly:

```json
{ "expectedVersion": 0, "preferences": { "memory": { "enabled": true } } }
```

Partial nested patches preserve other saved fields, including worldwide/unpaid/zero-stipend choices and shopping categories. A user may explicitly change unpaid/minimum stipend preferences; there is no imposed stipend floor. Supported notification modes are quiet/balanced/immediate. Personalization cannot be enabled while collection is off; disabling collection also turns personalization off. No AI provider or recommendation behavior is enabled by storing the flag.

For each item write, use the most recently returned epoch. Re-read after 409; do not blindly replay an old request or replace a newer user's correction. Retry of an already-committed create is a conflict, not a duplicate write; inspect the chosen UUID to reconcile ambiguous network outcomes. Correction uses full replacement of the item's fields with the next expectedVersion. There is no hidden revision body archive.

## Item inputs

Every PUT body is {expectedVersion,expectedEpoch,item}. All item schemas are strict and require approved:true. Input names are camelCase; stored/inspected item columns use snake_case. The returned write includes item and the new epoch; paginated record inspection/export also returns evidence_ids. GET a current item to learn its version; GET preferences to obtain the latest epoch.

- Records: kind (learning/struggle/project/technology/opportunity/goal), activity (reading/exploration/guided_practice/independent_practice/assessment/milestone/reflection/plan), title, details (default empty), occurredAt (ISO with offset), evidenceIds (max 10, default empty). Records do not have a proficiency field. Learning activity never automatically creates claims.
- Evidence: kind (reading/guided_practice/independent_work/assessment/project_artifact), assistance (none/guided/ai_assisted, default none), state (active/disputed/retracted, default active), title, notes, url (nullable HTTPS without credentials), skillKey (nullable lowercase slug), scope (nullable), observedAt, expiresAt (nullable after observation). verification_status is fixed user_reported; clients cannot set verified or an external assessor.
- Skills: skillKey, scope, level (foundation/intermediate/advanced), basis (self_reported/demonstrated), evidenceId, rubric, rubricVersion, assessmentOutcome (not_assessed/passed/needs_work), assessedAt, reviewDueAt, confidence (low/medium/high), notes. Optional evidence/assessment fields default null/not_assessed for self-report. Demonstrated claims require matching independent, unassisted, active, nonexpired evidence, passed rubric assessment and future review date. Assessor is always user. A corrected evidence item deletes dependent claims, requiring a fresh explicit assessment.

Example exposure record (replace the UUID path and epoch with your current values):

```json
{
  "expectedVersion": 0,
  "expectedEpoch": 1,
  "item": {
    "kind": "learning",
    "activity": "reading",
    "title": "Read Python comprehensions",
    "details": "Exposure only; not a proficiency assessment.",
    "occurredAt": "2026-12-20T09:00:00+05:30",
    "approved": true,
    "evidenceIds": []
  }
}
```

Deleting one item uses {expectedVersion,expectedEpoch}. Deleting all memory uses {expectedEpoch,confirm:"DELETE_PERSONAL_MEMORY"}. Preference reset uses {expectedVersion}. Complete erase preserves non-memory preferences, disables memory/personalization and advances control metadata, so stale requests cannot restore deleted data. Preference reset revokes collection/use but leaves memory available for later inspection/export/erase.

## Export protocol

1. GET /api/v1/memory/export?collection=records&limit=100. Save the returned epoch and preferences.
2. Follow nextCursor, supplying expectedEpoch for subsequent pages. Repeat evidence and skills with the same expectedEpoch. A null nextCursor means that collection is complete. Each attachment is one page, not the full account export.
3. If any request returns profile_changed (409), discard the mixed pages and restart at the new epoch. No persistent snapshot/file is created. In a quiet profile the three collections plus preferences form a complete current memory export.

Cursors use immutable created_at/id for ordering; corrections change version/updated_at and epoch, not the pagination key. Default limit 25, maximum 100. Stored UTC timestamps identify observations/assessments, not an unsupported claim of verification. The skills profile labels readiness as self_reported, demonstrated_by_user or needs_reassessment at read time.

## Error handling and limits

401 missing/invalid session; 403 wrong Origin; 400 invalid payload/reference/evidence or missing continuation epoch; 404 missing owner item; 409 version_conflict/profile_changed/memory_disabled; 413 oversized body; 415 wrong media type; 429 rate limited; 503 missing setup/database unavailable. SQL constraint/provider messages are never returned verbatim. Owner mutations and paginated export/inspection share a durable cap of 60 successful calls/minute; simple item/preference reads use owner-scoped RLS queries. Payload errors roll back atomically, including partial link replacements.

Only manual controls are implemented. No learning roadmap generation, recommendations, external evidence validation, integration imports, AI processing or Telegram/email memory commands yet. Deletion affects live database state; audit IDs/control metadata and any provider backups/previous downloads have distinct retention. Supabase migration deployment and live auth/RLS/concurrency verification remain setup tasks.

Export evaluatedAt is the database transaction time for that page. Epoch consistency protects stored facts; time-based skill readiness is evaluated per page and can age without a content mutation. Demonstration additionally requires descriptive evidence notes (at least 10 non-padding characters); project_artifact evidence needs its source URL. These are user-supplied artifacts/assessments, not external certification.

## Hosted domain concurrency checkpoint — 2026-12-21

Event-consumer consolidation/lease replacement, digest exclusive claims/policy revocation, and personal-memory correction/erase races passed on the disposable Mumbai project with independent CLI backends. See [HOSTED-DOMAIN-RACES.md](HOSTED-DOMAIN-RACES.md) for exact evidence, cleanup fix and coverage limits. No migrations, provider activation or UI changes.
