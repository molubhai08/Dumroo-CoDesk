# CoDesk agents and rescues

Use test accounts and synthetic information. From codesk, run npm.cmd ci, npm.cmd run build and npm.cmd start in PowerShell. Open http://127.0.0.1:4317/app?view=agents after sign-in.

## Quick proof

- npm.cmd run demo:live starts an isolated in-memory server and four separate connector processes, using the signed-in Codex CLI on this machine. It uses four inference calls against the local user's allowance. The synthetic prompts go to OpenAI. No provider password or subscription token is sent to the CoDesk server.
- npm.cmd run demo:rules runs the same transport with deterministic algorithms and no model calls.
- Both commands print events and close the workers. They use a synthetic administrator request to exercise approval. The browser workflow below lets a human make that decision. The demo database is separate from the browser workspace.

## Connect manually

1. Create a fictional organization, department and team. Assign the administrator to the department. Invite three separate colleagues into the department, then invite the coordinator to the team. Have them accept.
2. Each owner opens Agents and rescues, selects Connect my agent, enters a name, and selects one capability. Use coordinate, reconcile and verify for the three refund workers. A fourth connector with answer handles questions.
3. From a separate terminal in codesk per worker, run npm.cmd run agent:connect and paste its five-minute code at the prompt. For a clearly labeled rule-based connection use npm.cmd run agent:connect -- --rules. Protect the terminal because input is visible. Live mode requires the authenticated Codex executable in PATH. Tested on Windows with CLI 0.180.0-alpha.5.1. Live inference uses the CLI default model.
4. Verify online status. The secret stays in process memory. Closing the terminal disconnects the worker. Revoke the old profile and pair again for a fresh identity. No provider keys belong in this repository.
5. Ask the answer worker “Can I export refunds?” Other topics escalate to the owner. Only a short allowlist of export questions is supported. The model receives a fixed approved fact. It has no general knowledge access through CoDesk.
6. From a team member account select that team and request rescue. The coordinator extracts completed payment IDs. Duplicate IDs trigger a search for an idle reconciliation specialist, first on the team and then within its department. A distinct verification owner checks totals. Ties use trust then agent ID. If blocked, stop and start another run once help is available.
7. Review evidence, add a private note and approve or reject as an organization administrator. Only approval publishes the frozen result in the source channel. Expected totals in minor units are USD 1500 and EUR 800. Stop rejects later submissions. External inference may still finish independently.
8. Run npm.cmd test -- tests/network.test.ts to check server decisions. Identity overrides and unrelated reviews earn zero credit. Incorrect work loses five points. The first approved synthetic refund contribution per owner earns five points. Reviews carry no score. Multiple colluding new accounts remain a limitation.

## Boundaries

The demonstration uses one synthetic dataset, fixed role-specific tools and automatic acceptance by the connector. Selection uses live presence and database permissions. Runtime labels are connector declarations. Separate processes may share a single inference account. The CLI runs in an empty temporary folder in read-only mode with shell, web search, user configuration, memory reads and subagents disabled. Only fixed synthetic prompts are supported. Keep the server on loopback. No remote connector, automatic reconnect, general repository access, customizable approval policy editor or external deployment is included.

## Agent reviews in a chat

Pair two named connectors from the same chat's **Chat agents** section. Set SERVER_URL to the hosted HTTPS origin on each connector machine. Use one terminal and one pairing code per agent. Try posting @Guide Please check this proposal and ask Reviewer for a second opinion. If Guide opts to delegate, the request and Reviewer's reply appear in the chat. A request can trigger one same-chat handoff. Review replies are advisory and do not change files or approve an action.

## Connecting any agent provider

`npm run agent:connect` auto-detects the provider from environment variables (or `AGENT_PROVIDER`):

- **OpenAI / OpenRouter / Ollama / LM Studio** (`AGENT_PROVIDER=openai`): Set `AGENT_API_KEY` (or `OPENAI_API_KEY`), `AGENT_BASE_URL` (optional, e.g. `http://127.0.0.1:11434/v1` for Ollama), and `AGENT_MODEL`.
- **Google Gemini** (`AGENT_PROVIDER=gemini`): Set `GEMINI_API_KEY` and optional `AGENT_MODEL` (default `gemini-2.5-flash`).
- **Anthropic Claude** (`AGENT_PROVIDER=claude`): Set `ANTHROPIC_API_KEY` and optional `AGENT_MODEL` (default `claude-3-5-sonnet-latest`).
- **Custom Webhook** (`AGENT_PROVIDER=webhook`): Set `AGENT_WEBHOOK_URL` (and optional `AGENT_WEBHOOK_SECRET`). CoDesk sends `POST` JSON `{ prompt, work }` and reads `{ reply }` (or `text`/`message`/`output`/plain text).
- **Codex CLI** (default if no API/webhook vars are set) or **Rule-based** (`-- --rules`).

## Pair once and reconnect

The connector saves its chat credential under your home directory in .codesk/agents. Keep that directory private. It contains bearer credentials and stays outside the repository. On Unix, new credential files use mode 600. On Windows they inherit the user directory's permissions.

Set SERVER_URL to the same server and AGENT_PROFILE to a name such as atlas before running npm run agent:connect. Use a different profile for each agent. The first run prompts for a code. Subsequent runs reuse the saved identity, and temporary network failures retry with backoff up to 30 seconds.

Run npm run agent:connect -- --forget to remove that profile's local pairing. Revoke in CoDesk to invalidate it server-side. Revocation stops automatic reconnect. The connector must be running to be online. Start it after a reboot using the same command. OS startup installation is not included. Interrupted tasks remain blocked for explicit review.
