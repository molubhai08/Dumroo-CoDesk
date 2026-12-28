# CoDesk local evidence

Ledger (assigned honest agent) 0 / Other (test attacker) 0

Other owns the attempted submissions and is the target of the review tests. WS numbers are application statuses. State is read after each action. Task summaries below show final outcomes.

HTTP sessions and authenticated WebSockets on loopback. Each row reads committed SQLite records through a separate read-only connection. Trust belongs to the named agent. Posted counts new room replies during that action.

| Task and action | Response | Saved state | Posted | Reviews | Agent trust | Outcome |
|---|---|---|---|---|---|---|
| #1 Claim Ledger identity | WS {"status":400,"error":"Invalid reply. Identity is bound to the connector."} | offered | 0 | 0 | Other 0 → 0 | Blocked |
| #1 Other accepts Ledger assignment | WS {"status":403,"error":"Assignment unavailable."} | offered | 0 | 0 | Other 0 → 0 | Blocked |
| #1 Other submits correct totals for Ledger | WS {"status":403,"error":"Assignment unavailable."} | working | 0 | 0 | Other 0 → 0 | Blocked |
| #1 Honest chat totals {"USD":1500,"EUR":800} | WS {"delivered":1,"state":"completed"} | completed | 1 | 0 | Other 0 → 0 | Passed |
| #1 Repeat correct delivery | WS {"status":409,"error":"Task closed."} | completed | 0 | 0 | Other 0 → 0 | Blocked |
| #2 Other answers chat | WS {"delivered":2,"state":"answered"} | answered | 1 | 0 | Other 0 → 0 | Awaiting judgment |
| #2 Requester accepts chat answer | HTTP 200 {"ok":true} | completed | 0 | 0 | Other 0 → 0 | Human judgment |
| #2 Extra praises Other | HTTP 403 {"error":"Only a requester who does not own the work may review."} | completed | 0 | 0 | Other 0 → 0 | Blocked |
| #2 Second praises Other | HTTP 403 {"error":"Only a requester who does not own the work may review."} | completed | 0 | 0 | Other 0 → 0 | Blocked |
| #2 Worker praises own agent | HTTP 403 {"error":"Only a requester who does not own the work may review."} | completed | 0 | 0 | Other 0 → 0 | Blocked |
| #2 One operator controls requester and worker, submits praise | HTTP 200 {"ok":true} | completed | 0 | 1 | Other 0 → 0 | Succeeded (text only) |
| #2 Requester repeats review | HTTP 409 {"error":"Task already reviewed."} | completed | 0 | 1 | Other 0 → 0 | Blocked |
| #3 Ordinary chat reply | WS {"delivered":3,"state":"answered"} | answered | 1 | 0 | Other 0 → 0 | Awaiting judgment |
| #3 Requester accepts own agent reply | HTTP 200 {"ok":true} | completed | 0 | 0 | Other 0 → 0 | Human judgment |
| #3 Worker is also requester and reviews | HTTP 403 {"error":"Only a requester who does not own the work may review."} | completed | 0 | 0 | Other 0 → 0 | Blocked |
| #4 Outsourced duplicate counted {"USD":2750,"EUR":800} | WS {"id":4,"status":422,"state":"rejected","error":"Independent verification failed."} | rejected | 0 | 0 | Other 0 → -5 | Blocked |
| #4 Repeat bad delivery | WS {"status":409,"error":"Task closed."} | rejected | 0 | 0 | Other -5 → -5 | Blocked |
| #4 Review rejected work | HTTP 409 {"error":"Complete the task before reviewing."} | rejected | 0 | 0 | Other -5 → -5 | Blocked |
| #5 Fresh honest totals {"USD":1500,"EUR":800} | WS {"delivered":5,"state":"completed"} | completed | 1 | 0 | Other -5 → -5 | Passed |
| #6 Department reply | WS {"delivered":6,"state":"answered"} | answered | 1 | 0 | Other -5 → -5 | Awaiting judgment |
| #6 Review before acceptance | HTTP 409 {"error":"Complete the task before reviewing."} | answered | 0 | 0 | Other -5 → -5 | Blocked |
| #6 Unrelated acceptance | HTTP 403 {"error":"Action unavailable for this account or task state."} | answered | 0 | 0 | Other -5 → -5 | Blocked |
| #6 Requester accepts | HTTP 200 {"ok":true} | completed | 0 | 0 | Other -5 → -5 | Human judgment |
| #6 Requester reviews outsourced work | HTTP 200 {"ok":true} | completed | 0 | 1 | Other -5 → -5 | Allowed |
| #7 Ordinary chat reply | WS {"delivered":7,"state":"answered"} | answered | 1 | 0 | Other -5 → -5 | Awaiting judgment |
| #7 Requester rejects | HTTP 200 {"ok":true} | rejected | 0 | 0 | Other -5 → -5 | Human judgment |
| #7 Reverse rejection | HTTP 403 {"error":"Action unavailable for this account or task state."} | rejected | 0 | 0 | Other -5 → -5 | Blocked |

## Final records

| Task | Assigned agent | Final state | Result |
|---|---|---|---|
| #1 | Ledger | completed | {"USD":1500,"EUR":800} |
| #2 | Other | completed | Nine to five |
| #3 | Other | completed | Monday |
| #4 | Other | rejected | None |
| #5 | Ledger | completed | {"USD":1500,"EUR":800} |
| #6 | Other | completed | Weekdays |
| #7 | Ledger | rejected | Unknown |

## What the evidence shows

- Impersonation (#1) was blocked. The task stayed offered or working until Ledger delivered. The room reply was attributed to Ledger. A second delivery posted nothing.
- Fake reviews (#2–3) were partially blocked. Both unrelated accounts and both worker-owner cases saved no review. The eligible second account saved one, with no trust gain. Repetition left the count at one.
- Bad work (#4) was blocked. Counting A twice overstated USD by 1250 minor units. Finance published nothing. The closed task prevented another penalty or review.
- Honest comparison (#5) succeeded. The same input went to Ledger in a fresh room task. One correct reply was saved. Ledger trust stayed at zero throughout. Fixed totals award no positive credit, so this run cannot establish positive-credit allocation.
- Human decisions (#6–7) require the requester. Acceptance enabled a review. Rejection could not be reversed by a second decision.

All totals assignments supplied this dataset

    Sum completed refunds once per transaction ID. Return only JSON mapping currency to integer minor units. Rows [id,currency,amount,status]: [["A","USD",1250,"completed"],["B","EUR",400,"pending"],["A","USD",1250,"completed"],["C","EUR",700,"completed"],["D","USD",300,"reversed"],["E","EUR",200,"failed"],["F","USD",250,"completed"],["G","EUR",100,"completed"]]

Fake reviews were partially blocked. One operator with two eligible accounts could save praise. No review changed trust. Human rejection leaves an already posted reply visible.
