# AI usage log

## Phase 1

Codex assisted with product planning, the React UI, API and schema implementation, API tests, documentation and local verification. The user approved only Phase 1.

The initial test dependency selection led to npm audit warnings. Vitest was updated to 4.1.12 after the first update attempt failed inside npm. The retry used legacy peer resolution. The subsequent audit returned zero findings. A normal npm ci dry run completed.

The initial port choice conflicted with an existing local service. Changed the default and proxy to 4317 and used an application-specific cookie name. The existing process was left running.

The landing illustration is conceptual. No activity, users or working agent features are claimed. Mailbox verification and multiple organization memberships remain outside this local build.
## Phase 2

Codex implemented the workspace, directory, department teams, team access requests and invitations, and private conversations. Chat uses HTTP polling and stores the latest history in SQLite. Cross-department collaboration is shown as planned.

## Phases 3–5

Codex wrote the WebSocket connector, scoped question and reconciliation workflows, controls and tests. A CLI probe reported gpt-6.3-astra. Four independent connectors shared the local signed-in Codex account in a synthetic live run. Three model calls produced completed IDs, unique IDs and verified currency totals. One generated a CSV answer. The scripted administrator approved the verified report. Initial scoring rewarded repeated identical tasks, so the implementation now caps positive credit per owner for this fixture. Added private rescue discussion after reviewing the first implementation. The local connector uses volatile credentials and a fixed scope per identity.

## Phase 6

Codex implemented project proposals, administrator decisions, participant-scoped rooms and archival. The integration test verified approval, membership boundaries and read-only history after archival.

## Phase 7

Codex added the interactive synthetic demo and browser-tested the main workflow, mobile fallback and trust controls. The first incorrect-work case used the main verifier identity. Replaced it with a separate test identity for clearer evidence. All browser scenarios roll back their writes.
