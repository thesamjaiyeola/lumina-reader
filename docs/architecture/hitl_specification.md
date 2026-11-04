# Human-in-the-Loop (HITL) Specification

## 1. Principle & Purpose

In **SAM JAIYEOLA OS**, Human-in-the-Loop (HITL) is an **application-level architectural guarantee**, not a prompt guideline.

AI agents are generative and proposal engines; they do not possess unilateral authority to perform actions with real-world side effects. All operations that modify external systems, transmit communications, publish content, or alter persistent system rules must be paused by the application layer until Sam explicitly approves them.

---

## 2. Risk Classification Matrix

| Risk Tier | Classification | Description & Examples | System Behavior |
| :---: | :--- | :--- | :--- |
| **Tier 0** | **Autonomous / Read-Only** | Information gathering, summarization, draft generation, local file reading, internal plan synthesis. | Auto-approved. Executes immediately. |
| **Tier 1** | **Internal Modification** | Modifying internal knowledge base documents, saving operational records, creating new scheduled task definitions. | Execution permitted with asynchronous notification or review flag. |
| **Tier 2** | **External / High Impact** | Sending emails, dispatching Telegram broadcasts, triggering external webhooks via n8n, publishing social posts, making financial transactions. | **HARD BLOCKED**. Execution halts until explicit approval record is created in PostgreSQL. |

---

## 3. The Approval State Machine

```
              â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
              â”‚             ACTION PROPOSED             â”‚
              â”‚  (Agent determines action requires HITL)â”‚
              â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
                                   â”‚
                                   â–¼
              â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
              â”‚         PENDING_APPROVAL (Locked)       â”‚
              â”‚ - Row inserted into PostgreSQL approvalsâ”‚
              â”‚ - Subtask state set to WAITING_APPROVAL â”‚
              â”‚ - Dual alert sent to Web & Telegram     â”‚
              â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
                                   â”‚
                    â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”´â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
                    â”‚                             â”‚
                    â–¼                             â–¼
       â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”    â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
       â”‚   APPROVED BY SAM      â”‚    â”‚   REJECTED BY SAM      â”‚
       â”‚ (Signed with timestamp)â”‚    â”‚ (With feedback notes)  â”‚
       â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜    â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
                   â”‚                             â”‚
                   â–¼                             â–¼
       â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”    â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
       â”‚       EXECUTING        â”‚    â”‚        REVISING        â”‚
       â”‚ - Secure adapter runs  â”‚    â”‚ - Task returns to agentâ”‚
       â”‚ - Status = EXECUTED    â”‚    â”‚   with Sam's notes     â”‚
       â”‚ - Audit log stamped    â”‚    â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
       â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
```

---

## 4. Enforcement Implementation Mechanics

1. **State Blocking**:
   When a subtask hits a Tier 2 action, the executor creates an `ApprovalRequest` record in PostgreSQL with status `PENDING` and yields execution. The task runner will not invoke the downstream integration adapter.
2. **Notification Dispatch**:
   - **Telegram**: Sends an alert message to Sam's authorized ID with a summary of the action, affected organization, cost/risk estimate, and inline buttons: `[Approve]` and `[Reject]`.
   - **Web Dashboard**: Displays the request on the *Pending Approvals Queue* with full context, proposed diffs, and payload inspectability.
3. **Cryptographic / Timestamped Decision**:
   When Sam clicks *Approve* (either in Telegram or the Web UI), the backend verifies Sam's session/identity, updates the row to `APPROVED`, records `approved_at`, and resumes the worker to execute the action.
4. **Audit Immutability**:
   Every approval and rejection is permanently recorded in the `audit_logs` table for compliance, post-mortem analysis, and system tuning.
