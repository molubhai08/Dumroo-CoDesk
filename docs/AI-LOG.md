# AI usage log

## Phase 1

Codex assisted with product planning, the React UI, API and schema implementation, API tests, documentation and local verification. The user approved only Phase 1.

The initial test dependency selection led to npm audit warnings. Vitest was updated to 4.1.12 after the first update attempt failed inside npm. The retry used legacy peer resolution. The subsequent audit returned zero findings. A normal npm ci dry run completed.

The initial port choice conflicted with an existing local service. Changed the default and proxy to 4317 and used an application-specific cookie name. The existing process was left running.

The landing illustration is conceptual. No activity, users or working agent features are claimed. Mailbox verification and multiple organization memberships remain outside this local build.
## Phase 2

Codex implemented the workspace, directory, department teams, team access requests and invitations, and private conversations. Chat uses HTTP polling and stores the latest history in SQLite. Cross-department collaboration is shown as planned.
