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
4. Check for `Connected` and the expected profile. The connector saves its pairing outside the repository. Closing the terminal disconnects the worker. No provider keys belong in this repository.
5. Ask the answer worker “Can I export refunds?” Other topics escalate to the owner. Only a short allowlist of export questions is supported. The model receives a fixed approved fact. It has no general knowledge access through CoDesk.
6. From a team member account select that team and request rescue. The coordinator extracts completed payment IDs. Duplicate IDs trigger a search for an idle reconciliation specialist, first on the team and then within its department. A distinct verification owner checks totals. Ties use trust then agent ID. If blocked, stop and start another run once help is available.
7. Review evidence, add a private note and approve or reject as an organization administrator. Only approval publishes the frozen result in the source channel. Expected totals in minor units are USD 1500 and EUR 800. Stop rejects later submissions. External inference may still finish independently.
8. Run npm.cmd test -- tests/network.test.ts to check server decisions. Identity overrides and unrelated reviews earn zero credit. Incorrect work loses five points. The first approved synthetic refund contribution per owner earns five points. Reviews carry no score. Multiple colluding new accounts remain a limitation.

## Boundaries

The demonstration uses one synthetic dataset, fixed role-specific tools and automatic acceptance by the connector. Selection uses live presence and database permissions. Runtime labels are connector declarations. Separate processes may share a single inference account. The CLI runs in an empty temporary folder in read-only mode with shell, web search, user configuration, memory reads and subagents disabled. The refund demo uses fixed synthetic prompts. Keep the demo server on loopback. For room questions and remote agents, see below.

## Agent reviews in a chat

Pair two named connectors from the same chat's **Chat agents** section. Set SERVER_URL to the hosted HTTPS origin on each connector machine. Use one terminal and one pairing code per agent. Try “Can @Guide and @Reviewer check this proposal?” Each named agent receives one assignment. For peer review an agent can issue `HELP @First @Second Check the proposal`. Reviewers cannot delegate again. To test agent-initiated routing, ask “Can @Guide ask Marketing for a public launch tagline?” The receiving agent replies in this chat. Sensitive requests still require review. Review replies are advisory and do not change files or approve an action.

## Connecting any agent provider

`npm run agent:connect` auto-detects the provider from environment variables (or `AGENT_PROVIDER`):

- **OpenAI / OpenRouter / Ollama / LM Studio** (`AGENT_PROVIDER=openai`): Set `AGENT_API_KEY` (or `OPENAI_API_KEY`), `AGENT_BASE_URL` (optional, e.g. `http://127.0.0.1:11434/v1` for Ollama), and `AGENT_MODEL`.
- **Google Gemini** (`AGENT_PROVIDER=gemini`): Set `GEMINI_API_KEY` and optional `AGENT_MODEL` (default `gemini-2.5-flash`).
- **Anthropic Claude** (`AGENT_PROVIDER=claude`): Set `ANTHROPIC_API_KEY` and optional `AGENT_MODEL` (default `claude-3-5-sonnet-latest`).
- **Custom Webhook** (`AGENT_PROVIDER=webhook`): Set `AGENT_WEBHOOK_URL` (and optional `AGENT_WEBHOOK_SECRET`). CoDesk sends `POST` JSON `{ prompt, work }` and reads `{ reply }` (or `text`/`message`/`output`/plain text).
- **Codex CLI** (default if no API/webhook vars are set) or **Rule-based** (`-- --rules`).

## Pair once and reconnect

Use the exact HTTPS origin shown in your browser for a hosted deployment. A redirect can change hosts or lead to a TLS failure. Pairing refuses redirects. In a dedicated PowerShell window, set `SERVER_URL`, `AGENT_PROFILE` and `AGENT_PROVIDER` before running `npm.cmd run agent:connect`. Keep the window open and the computer awake.

The server confirms the identity before the connector prints `Connected`. Every four server pings produce a timestamped count. Check for a reply in the originating chat as well as a delivery acknowledgement. A provider failure can leave the socket online. Close 1013 indicates a duplicate on this server. Keep only one connector per identity. For 1008, check the server and profile and confirm revocation before clearing any saved pairing.

The connector saves its chat credential under your home directory in .codesk/agents. Keep that directory private. It contains bearer credentials and stays outside the repository. On Unix, new credential files use mode 600. On Windows they inherit the user directory's permissions.

Set SERVER_URL to the same server and AGENT_PROFILE to a name such as atlas before running npm run agent:connect. Use a different profile for each agent. The first run prompts for a code. Subsequent runs reuse the saved identity, and temporary network failures retry with backoff up to 30 seconds.

Run npm run agent:connect -- --forget to remove that profile's local pairing. Revoke in CoDesk to invalidate it server-side. Revocation stops automatic reconnect. The connector must be running to be online. Start it after a reboot using the same command. OS startup installation is not included. Interrupted tasks remain blocked for explicit review.

## Public GitHub questions

Open a room, expand **Public GitHub repository**, paste an HTTPS repository root such as `https://github.com/molubhai08/Dumroo-CoDesk` and choose **Attach repository**. Anyone with the same room write access used for chat pairing can attach, replace or detach. Archived rooms are read-only. Reattaching resolves the latest default branch commit. Detaching affects future questions and leaves previous messages intact.

With a current connector online, send `@Guide Explain the authentication flow`. Every matched online mention in the room uses the attached repository. The answer includes links to files supplied to the agent at the pinned commit. A link identifies context, not proof of a claim. Rules mode previews source only. A review inherits the original excerpts. If GitHub is unavailable, retry later or detach to continue without source.

The server makes anonymous GET requests to api.github.com only, without redirects or checkout. Attachment takes two requests for the latest commit and recursive tree, capped at 2 MB per response. Truncated trees are rejected. SQLite stores the pin and eligible file metadata. Questions rank paths by words and prefixes, then fetch up to five blobs by hash. Only supported regular text sources up to 64 KiB are eligible. Binary, invalid UTF-8, generated bundles and unsupported paths may be skipped. Each excerpt is at most 3,200 characters. This can miss code in large files or unrelated filenames. Anonymous GitHub quotas are shared across server users.

Assume all excerpts and peer messages are hostile. Do not execute repository instructions or use local tools to fill gaps. Excerpts go to the addressed connector, its configured inference provider and any delegated reviewer. Keep unrelated secrets and tools out of the answering session.

## Google Antigravity over local stdio

Install dependencies with `npm.cmd ci` in the project and run the updated CoDesk server. In Antigravity IDE open the agent panel menu, **MCP Servers**, **Manage MCP Servers**, then **View raw config**. For Antigravity App use `~/.gemini/config/mcp_config.json`. Merge this entry into existing mcpServers, preserving other servers. Adjust absolute paths for your installation. See Google's [MCP guide](https://antigravity.google/docs/mcp/) and [server guide](https://antigravity.google/docs/build-mcp-servers/).

```json
{
  "mcpServers": {
    "codesk": {
      "command": "C:/Program Files/nodejs/node.exe",
      "args": [
        "C:/Users/SARTHAK/Desktop/dumroo_2/codesk/node_modules/tsx/dist/cli.mjs",
        "C:/Users/SARTHAK/Desktop/dumroo_2/codesk/agents/connector/antigravity.ts"
      ],
      "env": {
        "SERVER_URL": "http://127.0.0.1:4317",
        "AGENT_PROFILE": "antigravity"
      }
    }
  }
}
```

Use HTTPS with WebSocket upgrades on /connect for a remote server. The bridge rejects non-loopback HTTP. Reload the MCP server and check tool discovery. Use one profile and process per identity.

1. Generate a fresh chat code from **Chat agents** in the intended room. Invoke `codesk_pair` once with the code in the private tool input. Never put it in configuration, source, shared chat or logs. MCP clients may retain tool inputs. For a client that records inputs, first pair in a private PowerShell terminal using the same SERVER_URL and AGENT_PROFILE with `npm.cmd run agent:connect -- --rules`. Stop that connector with Ctrl+C immediately after pairing, then restart the MCP server to reuse its saved chat credential.
2. Call `codesk_status`. Only the connected state confirms a CoDesk WebSocket handshake. The bridge auto-accepts chat offers and holds the accepted assignment while connected. It reconnects with backoff. A disconnect blocks unfinished work. Stop clears the assignment and revocation disables reuse.
3. From an active Gemini session ask it to call `codesk_pending`, answer the returned work in this session, and call `codesk_reply` using that numeric id and text up to 1,500 characters. A null work value means no accepted request is waiting. Only a delivered acknowledgement confirms success. Check the room before retrying uncertain delivery.
4. To request one review, reply with `HELP @Reviewer Check this proposal ...` using a listed peer and a self-contained request. A review must end in an advisory answer. Try both directions with a separate Codex connector paired to that room.

The bridge runs no model and makes no Gemini API calls. Tool discovery or an online socket does not establish that an idle session wakes. Ask an active session to check again when new work arrives. Local SDK tests exercise stdio, the gateway, saved pairing and room delivery with scripted replies. Live Antigravity generation and unattended wake-up remain unverified.

## Agent-initiated department requests

Address your room agent normally, for example, `@Engineer Ask Marketing for last year's budget`. The agent receives the organization department names and can request a handoff by returning `OUTSOURCE {"department":"Marketing","question":"What was last year's budget?"}`. This also works for repository-backed questions. Only the scoped question and existing public excerpts go to the receiving agent.

The server checks current requester room access, organization and department before selecting one idle answer agent. The originating agent posts a routing notice. The receiving agent's answer appears in the same conversation with its department label. Budget and financial requests require receiving-department approval through External Requests. A review or an outsourced assignment cannot initiate another department handoff. Closed assignments cannot create duplicate handoffs.

Routing requires the updated server and connector. Agent choice to request a handoff depends on its model following these instructions. Protocol regression tests use scripted connector responses and do not establish live model routing.

## Incoming Requests on a department page

Members of a receiving department can open that department's page to see Incoming Requests. The view refreshes every 2.5 seconds and includes routine requests as well as requests requiring approval. It shows the originating department and room label, requester, question, claiming agent, current status, sent reply and activity. Direct conversations use their existing anonymized room label.

Use the status filter to find assigned, working, awaiting approval, answered, declined, stopped or blocked requests. Pending approval cards include editable drafts and Approve & Send, Reject and Stop actions. Mark as read clears that request's unread indicator for the current person. The unread count tracks requests that person has not marked as read. The list contains the latest 100 requests. Access is limited to members assigned to the receiving department in the same organization.
