# CoDesk · Phase 1

For the final hackathon package, see the [submission brief](docs/SUBMISSION.md), [demo recording script](docs/DEMO-SCRIPT.md), and [agent setup](docs/AGENT-CONNECTION.md).

Local test workspace for accounts, department administration and invitations. Use fictional names, unique test passwords and test email addresses only. The email is an account identifier. Mailbox ownership is unverified. Anyone holding an invitation who can register its intended address can claim it.

## Run on Windows

From the codesk directory with Node 22.15.1 and npm 11.4.0 or a compatible installation, run these commands in PowerShell.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

Open http://127.0.0.1:4317 in a browser. Stop with Ctrl+C. For development, use npm.cmd run dev and open the Vite URL it prints. Vite proxies API calls to loopback port 4317. Restart the API after backend edits.

The server reads process environment variables directly. See .env.example for defaults. The SQLite file is created automatically in data. Use the default port with the dev proxy. Only use HTTP on loopback. HTTPS deployments require secure cookies and further hardening. Cookies are shared across ports on the same host, so use a trusted local environment.

## Review the workflow

1. Sign up, create an organization and open Manage departments and members.
2. Add Engineering and Marketing. Use the Members dropdown to assign yourself. Changes save immediately.
3. Create an Engineering invitation for a second fictional email and copy the link. Keep the link private. It expires in 24 hours and works once.
4. Open it in a private window. Register with that email or follow Log in for an existing account. Review and accept.
5. Confirm the department and member role. Try opening /app/settings/organization as the member. Refresh the admin page to see the new member.
6. Log out and sign back in to verify persistence.

One organization per account in this phase. No mailbox delivery, recovery, agent connections or interactive demo yet. Sessions expire after seven days. Role permissions currently live in shared/permissions.ts.

## Checks

Run npm.cmd test for isolated in-memory API tests, npm.cmd run lint for ESLint and npm.cmd run build for both TypeScript checks and the browser bundle.

## Phase 1 file manifest

The following paths are relative to codesk. Generated dependencies, build output and runtime data are excluded.
```text
.env.example
.gitignore
client/api/auth.ts
client/api/http.ts
client/api/workspace.ts
client/App.tsx
client/components/ui/Button.tsx
client/components/ui/Input.tsx
client/components/ui/ViewState.tsx
client/context/AuthContext.tsx
client/hooks/useSession.ts
client/main.tsx
client/pages/InvitationPage.tsx
client/pages/LandingPage.tsx
client/pages/LoginPage.tsx
client/pages/NotFoundPage.tsx
client/pages/OnboardingPage.tsx
client/pages/OrganizationSettingsPage.tsx
client/pages/SignupPage.tsx
client/pages/WorkspacePage.tsx
client/routes.tsx
client/styles.css
data/.gitkeep
docs/AI-LOG.md
eslint.config.js
index.html
package-lock.json
package.json
public/codesk.svg
README.md
server/app.ts
server/config.ts
server/db/database.ts
server/db/migrate.ts
server/db/schema.sql
server/index.ts
server/middleware/authenticate.ts
server/middleware/authorize.ts
server/middleware/errors.ts
server/middleware/security.ts
server/middleware/validate.ts
server/routes/auth.ts
server/routes/invitations.ts
server/routes/organizations.ts
server/services/audit.ts
server/services/auth.ts
server/services/invitations.ts
server/services/membership.ts
server/services/permissions.ts
shared/permissions.ts
shared/schemas.ts
shared/types.ts
tests/auth.test.ts
tests/invitations.test.ts
tests/permissions.test.ts
tests/setup.ts
tsconfig.json
tsconfig.server.json
vite.config.ts
vitest.config.ts
```

## Phase 2 review

Assign the administrator to a department in Organization settings before creating a team. In the workspace, choose **Create Team**, create a department team, then open its profile and invite a colleague. The colleague can review the invitation from the directory. Both members can open the private general channel and exchange messages. Use **Message** next to a colleague in the directory to open a direct conversation.

Team and conversation membership is checked on the server. Team profiles are visible within the organization. Chat polls while the page is visible and displays the latest 100 messages per room. Cross-department team creation is shown as planned.

Phase 2 changed client/pages/WorkspacePage.tsx, client/styles.css, server/app.ts, server/db/schema.sql, shared/schemas.ts, shared/types.ts, README.md and docs/AI-LOG.md. It added client/api/{rooms,teams}.ts, client/components/workspace/{Sidebar,DetailsPanel,CreateTeamDialog}.tsx, client/components/conversation/Conversation.tsx, client/pages/{DirectoryPage,DepartmentPage,TeamPage}.tsx, server/routes/{teams,rooms}.ts, server/services/{teams,messaging}.ts and tests/{teams,rooms}.test.ts.


## Phases 3–5

See [Agent connection and verification](docs/AGENT-CONNECTION.md) for the live and deterministic commands, model usage, browser workflow, and limitations. The Phase 1 and Phase 2 sections describe earlier milestones.

## Phase 6

Use **Create Team → Cross-department Collaboration** to propose a project and select named participants from at least two departments. Review proposals under **Projects → Proposals and approvals**. An organization administrator approves or rejects the proposal. Only named participants can enter the shared room after approval. Project owners and administrators can archive the project, making its conversation read-only.

## Phase 7 browser demo

Open http://127.0.0.1:4317/demo or choose Try demo workspace. Ask Guide, start reconciliation, resolve the duplicate, verify and approve. Reset to try stopping a task or taking Ledger offline. The trust checks run in temporary scenarios. The browser uses simulated agents and real backend decisions. Reset or refresh clears the current choices.
