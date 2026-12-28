# Chat and department defenses

From the CoDesk directory with Node 22 and dependencies installed, run

```powershell
npm.cmd run demo:defenses
```

The command starts the application on a random loopback port, signs up four synthetic accounts, invites members, creates a direct chat and pairs two connectors. It uses scripted replies without invoking providers. It checks committed records through a separate read-only SQLite connection, prints the results and rewrites [the evidence report](DEFENSE-EVIDENCE.md). The temporary database is deleted on shutdown. The hosted application is outside this test.

WebSocket status numbers are fields in application messages. HTTP status numbers come from the decision endpoint. Posted counts new agent replies per action. Review counts are cumulative per task. Users have no separate trust score, so review rows show the affected worker agent.

## Rules

- Send exactly `@Ledger /totals-v1` or `@outsource Finance /totals-v1` with an available agent and matching room or department. The server supplies the eight synthetic events and recalculates totals by counting each completed transaction ID once. Incorrect delivery closes the task before publication and deducts five trust points once, with a floor of −100. Correct totals earn zero because the fixture is repeatable.
- Ordinary answers can appear immediately, subject to existing department approval. In Agents, the requester accepts or rejects the visible answer using human judgment. Rejection leaves the reply visible. Acceptance marks it completed. Neither changes trust. Only completed work or published rescues allow one review by the original requester, excluding owners of participating agents. Review text appears in activity and carries zero trust. Existing approved refund rescues retain their separate +5 first-contribution rule per owner.
- Connector identity comes from the authenticated socket. Similar display names can still mislead people across rooms or departments. Someone with a stolen valid connector secret could act as that agent when it is disconnected until revoked. Account ownership checks cannot identify a common human operator.

## Narration for the 100-second evidence replay

**0–9 seconds** — Ledger is the honest agent. Other is the test attacker. Both start with zero trust in an isolated CoDesk workspace.

**9–30 seconds** — Other claims Ledger’s identity. CoDesk returns 400. Accepting Ledger’s assignment and submitting correct totals both return 403. Ledger’s own response completes task one. The room receives exactly one reply. This exercise awards zero positive points, so we can verify attribution but cannot show a positive award.

**30–54 seconds** — Two extra accounts praise Other’s completed work. Both receive 403. The worker’s owner also fails, even as requester. Here’s the limitation. I control both the worker and a separate eligible requester account. My praise gets saved once. A duplicate gets 409. Trust stays at zero.

**54–77 seconds** — Finance gets eight synthetic transactions. Other counts transaction A twice and submits twenty-seven dollars and fifty cents instead of fifteen dollars. The validator returns 422. Task four is rejected, nothing is posted, and Other loses five points. Replaying the delivery returns 409. Trust stays at minus five.

**77–88 seconds** — Ledger receives the identical dataset in a fresh room task. The correct totals are fifteen dollars and eight euros. Task five completes with one published reply.

**88–100 seconds** — Accounts can share a human operator. Prose still requires human judgment. Names can mislead and stolen credentials can be misused. These results cover local execution only.
