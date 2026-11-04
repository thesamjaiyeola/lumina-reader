# SAM JAIYEOLA OS - System Architecture

## 1. Architectural Vision & Core Philosophy

**SAM JAIYEOLA OS** is architected as an executive multi-agent platform tailored to the personal workflows, high-level leadership, and organizational outputs of Sam Jaiyeola.

The design is governed by five non-negotiable principles:
1. **Human Sovereignty via Application-Level HITL**: The human principal retains final authority. Sensitive actions (communications, financial moves, publishing, automated triggers) cannot execute based on an LLM's self-restraint; they are halted by hard application-level permission barriers and state machine transitions.
2. **PostgreSQL as the Single Operational Core**: All state, task queues, approval records, agent registrations, and operational history reside in PostgreSQL. No competing embedded engines (such as SQLite) are permitted, eliminating operational drift and concurrency bottlenecks.
3. **Structured Delegation over Agent Chatter**: Autonomous agents do not converse informally. All interactions follow formal, typed task contracts: **Assignment $\rightarrow$ Execution $\rightarrow$ Result Validation $\rightarrow$ Shared Operational Record**, coordinated strictly by the Chief of Staff.
4. **Multi-Organization Tenant Separation**: Knowledge, assets, and operational logs are strictly partitioned across organizational boundaries to prevent cross-entity context contamination.
5. **Dynamic Agent Registry**: The orchestrator is decoupled from concrete agent implementations. Agents declare their capabilities, input schemas, and permission levels via an extensible registry pattern.

---

## 2. High-Level System Architecture Diagram

```
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚                        HUMAN INTERFACE LAYER                           â”‚
â”‚  â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”    â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”  â”‚
â”‚  â”‚    Web Dashboard (Local)     â”‚    â”‚   Telegram Interface (Bot)   â”‚  â”‚
â”‚  â”‚ (Kanban, Approvals, Memory)  â”‚    â”‚  (Voice Ingestion, Approvals)â”‚  â”‚
â”‚  â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜    â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜  â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
                  â”‚                                   â”‚
                  â–¼                                   â–¼
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚                    APPLICATION GATEWAY & API LAYER                     â”‚
â”‚  - Authentication & Role-Based Access Control                          â”‚
â”‚  - Multi-Organization Context Switcher                                 â”‚
â”‚  - Request Router & Input Normalizer                                   â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
                                    â”‚
                                    â–¼
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚                   CORE ORCHESTRATION & HITL ENGINE                     â”‚
â”‚  â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”  â”‚
â”‚  â”‚                 Central AI Chief of Staff                        â”‚  â”‚
â”‚  â”‚  - Intent decomposition        - Execution plan synthesis        â”‚  â”‚
â”‚  â”‚  - Task assignment router      - Result quality verification     â”‚  â”‚
â”‚  â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜  â”‚
â”‚                  â”‚                                   â”‚                 â”‚
â”‚                  â–¼                                   â–¼                 â”‚
â”‚  â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”    â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”  â”‚
â”‚  â”‚    Dynamic Agent Registry    â”‚    â”‚  HITL Permission Gatekeeper  â”‚  â”‚
â”‚  â”‚  (Capability discovery &     â”‚    â”‚ (State machine: PENDING,     â”‚  â”‚
â”‚  â”‚   contract verification)     â”‚    â”‚  APPROVED, REJECTED, EXECUTEDâ”‚  â”‚
â”‚  â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜    â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜  â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
                   â”‚                                  â”‚
                   â–¼                                  â”‚
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”          â”‚
â”‚        SPECIALIZED AGENTS FLEET          â”‚          â”‚
â”‚  â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”    â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”  â”‚          â”‚
â”‚  â”‚   Ministry    â”‚    â”‚   Business    â”‚  â”‚          â”‚
â”‚  â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜    â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜  â”‚          â”‚
â”‚  â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”    â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”  â”‚          â”‚
â”‚  â”‚   Research    â”‚    â”‚    Writing    â”‚  â”‚          â”‚
â”‚  â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜    â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜  â”‚          â”‚
â”‚  â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”    â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”  â”‚          â”‚
â”‚  â”‚   Marketing   â”‚    â”‚ Social Media  â”‚  â”‚          â”‚
â”‚  â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜    â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜  â”‚          â”‚
â”‚  â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”    â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”  â”‚          â”‚
â”‚  â”‚    Product    â”‚    â”‚  Operations   â”‚  â”‚          â”‚
â”‚  â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜    â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜  â”‚          â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜          â”‚
                   â”‚                                  â”‚
                   â–¼                                  â–¼
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚                     FOUR-TIER KNOWLEDGE & STORAGE                      â”‚
â”‚  â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”  â”‚
â”‚  â”‚ PostgreSQL 16+ (Sole Operational Database)                       â”‚  â”‚
â”‚  â”‚ - Organizations  - Tasks & Subtasks   - Approvals State Machine  â”‚  â”‚
â”‚  â”‚ - Agent Registry - Audit Log History  - Operational Records      â”‚  â”‚
â”‚  â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜  â”‚
â”‚  â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”  â”‚
â”‚  â”‚ Knowledge Base Substrate                                         â”‚  â”‚
â”‚  â”‚ - Tier 1: Personal/Executive (Sam's voice, heuristics, vision)   â”‚  â”‚
â”‚  â”‚ - Tier 2: Organizational Knowledge (Per-org partitioned archives)â”‚  â”‚
â”‚  â”‚ - Tier 3: Operational Records (Structured historical records)     â”‚  â”‚
â”‚  â”‚ - Tier 4: Working Context (Ephemeral agent scratchpads)          â”‚  â”‚
â”‚  â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜  â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
                                    â”‚
                                    â–¼
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚                       INTEGRATION ADAPTER LAYER                        â”‚
â”‚  â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”  â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”  â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”  â”‚
â”‚  â”‚   OpenRouter    â”‚  â”‚    Local n8n    â”‚  â”‚      Future Canva      â”‚  â”‚
â”‚  â”‚  Model Gateway  â”‚  â”‚  Automation Bus â”‚  â”‚   Creative Connector   â”‚  â”‚
â”‚  â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜  â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜  â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜  â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
```

---

## 3. The Four-Tier Knowledge & Memory Architecture

To balance deep contextual awareness with strict data hygiene, knowledge in SAM JAIYEOLA OS is partitioned into four distinct operational tiers:

```
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚ TIER 1: PERSONAL & EXECUTIVE CONTEXT                                    â”‚
â”‚ Scope: Global to Sam Jaiyeola                                           â”‚
â”‚ Storage: Curated Markdown repository (`knowledge/personal/`)           â”‚
â”‚ Contents: Core philosophical convictions, voice profile, communication  â”‚
â”‚           style guides, personal priorities, and leadership heuristics. â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚ TIER 2: ORGANIZATIONAL KNOWLEDGE                                        â”‚
â”‚ Scope: Partitioned by Organization Tenant                               â”‚
â”‚ Storage: `knowledge/organizations/<org_id>/` + Vector Indexing          â”‚
â”‚ Contents: Entity-specific playbooks, theological treatises, commercial â”‚
â”‚           proposals, program curricula, policies, and strategic roadmapsâ”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚ TIER 3: OPERATIONAL RECORDS                                             â”‚
â”‚ Scope: Auditable, queryable system history                              â”‚
â”‚ Storage: PostgreSQL relational tables (`tasks`, `approvals`, `records`) â”‚
â”‚ Contents: Completed deliverables, task timelines, approval decisions,   â”‚
â”‚           performance telemetry, and inter-agent action logs.           â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚ TIER 4: AGENT WORKING CONTEXT                                           â”‚
â”‚ Scope: Ephemeral, task-bound execution memory                           â”‚
â”‚ Storage: In-memory runtime context / scratchpad tables                  â”‚
â”‚ Contents: Intermediary reasoning, draft candidate snippets, and tool   â”‚
â”‚           outputs. Wiped or summarized upon task closure.               â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
```

---

## 4. Multi-Organization Separation Model

SAM JAIYEOLA OS natively enforces multi-organization tenancy. Every task, approval request, document, and memory chunk belongs to an explicit **Organization Context**:

| Organization Identifier | Formal Name | Primary Operational Focus |
| :--- | :--- | :--- |
| `sam_executive` | **Sam Jaiyeola (Personal & Executive)** | Personal brand, personal investments, board governance, daily agenda |
| `unveiled_faces` | **Unveiled Faces International Ministry** | Sermons, Bible studies, discipleship frameworks, pastoral writings |
| `execution_company` | **The Sam Jaiyeola Execution Company** | Corporate advisory, management consulting, operational execution plans |
| `skillbridge_africa` | **SkillBridge Africa** | Youth empowerment, tech talent acceleration, workforce partnerships |

### Tenant Isolation Rules
1. **Context Boundary**: An agent working on an `unveiled_faces` task cannot inject `execution_company` client data into its context window unless explicitly authorized by a cross-tenant executive task issued by the Chief of Staff.
2. **Storage Separation**: Knowledge assets are housed in dedicated subdirectories (`knowledge/organizations/<org_id>/` and `knowledge/organizations/clients/<client_slug>/`) and flagged with `organization_id` foreign keys in PostgreSQL.
3. **Permission Matrix**: Policies governing actions (e.g., social publishing, email distribution) vary per organization and are defined in `knowledge/policies/`.

### External Client Organization Onboarding
The Sam Jaiyeola Execution Company provides corporate advisory, strategic execution, and management consulting services. External client engagements require strict tenant isolation and dynamic onboarding:

1. **First-Class Database Representation**: Every external client is registered as a first-class tenant record in the `organizations` table in PostgreSQL. PostgreSQL is the authoritative source for access control and operational boundaries.
2. **Parent-Child Hierarchy**:
   - `execution_company` serves as the managing parent organization (`parent_organization_id`).
   - Proposed schema requirements for `organizations`: `organization_type` (`INTERNAL_CORE`, `CLIENT`, `VENTURE`), `is_client: BOOLEAN`, and `parent_organization_id: FK NULLABLE`.
3. **Filesystem Organization**: Knowledge files for clients are maintained at:
   `knowledge/organizations/clients/<client_slug>/`
   *(Filesystem folders organize human-readable knowledge resources, while PostgreSQL enforces operational records and tenant isolation).*
4. **Context Injection Boundaries**: Agents assigned to client deliverables receive:
   - Authorized client context from `knowledge/organizations/clients/<client_slug>/`.
   - Approved Execution Company delivery methodologies, frameworks, and playbooks from `knowledge/organizations/execution_company/`.
5. **Absolute Confidentiality Between Clients**: One client's confidential strategies, metrics, and deliverables must **never** be accessible to another client. Cross-client query access is blocked at both the database and application levels.
6. **Dynamic Code-Free Onboarding**: Adding a client is achieved entirely at runtime via database record insertion and folder initialization. No application source code modifications are required to onboard new client organizations.

---

## 5. Chief of Staff & Inter-Agent Coordination

### The Orchestrator Loop
The Chief of Staff functions as the executive interface between Sam and the specialized agents:

1. **Intake & Intent Parsing**: Accepts an instruction from Sam via Web Dashboard or Telegram.
2. **Context Resolution**: Determines the relevant Organization and retrieves Tier 1 & Tier 2 context.
3. **Decomposition & Plan Synthesis**: Breaks the instruction into atomic subtasks with typed inputs and expected deliverables.
4. **Dynamic Delegation**: Consults the `AgentRegistry` to assign subtasks to the most qualified agents.
5. **Execution Supervision**: Dispatches tasks and monitors status via PostgreSQL state updates.
6. **Synthesis & Quality Gate**: Aggregates subtask deliverables, checks for alignment with Sam's standards, and compiles the final executive response.

### Structured Task Assignment Contract
Agents do not communicate via freeform chatter. All communication is modeled as strongly typed records:

```json
{
  "task_id": "tsk_20261103_001",
  "organization_id": "unveiled_faces",
  "assigned_by": "chief_of_staff",
  "assigned_to": "ministry_agent",
  "task_type": "sermon_exegetical_study",
  "input_payload": {
    "scripture_passage": "Romans 8:1-11",
    "theme": "Life in the Spirit",
    "target_audience": "Sunday Leadership Service"
  },
  "context_references": [
    "knowledge/organizations/unveiled_faces_ministry/theology/romans_series.md"
  ],
  "requires_approval": false,
  "status": "ASSIGNED"
}
```

When an agent completes a task, it emits a standardized `TaskResult` containing:
- Structured output artifact (Markdown, JSON, or asset link).
- Metadata (model used, tokens consumed, citations used).
- Proposed next actions (if any).

---

## 6. Application-Level Human-in-the-Loop (HITL) Enforcement

In SAM JAIYEOLA OS, human approval is **not an LLM recommendation**; it is an **application-level barrier**:

```
Agent Proposes Action
         â”‚
         â–¼
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚ Does Action Require Approval?â”‚â”€â”€â”€ NO â”€â”€â”€â–º Direct Safe Execution
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
               â”‚ YES
               â–¼
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚ Create Approval Record in DB â”‚ (Status = PENDING)
â”‚ (Halt execution thread)      â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
               â”‚
               â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
               â–¼                                        â–¼
    Notify Web Dashboard                        Send Telegram Alert
   (Review diff & actions)                     (Inline Approve/Reject)
               â”‚                                        â”‚
               â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
                                   â”‚
                                   â–¼
                        Sam Reviews & Decides
                                   â”‚
               â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”´â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
               â–¼                                       â–¼
     [ REJECT / REVISE ]                      [ APPROVE ]
               â”‚                                       â”‚
               â–¼                                       â–¼
     Task returns to agent                 State changes to APPROVED
     with Sam's feedback                   Secure action executes
                                           Audit log recorded
```

### Risk Classification
- **Tier 0 (Safe / Autonomous)**: Internal research, summarization, draft generation, local file reading. Automatically permitted.
- **Tier 1 (Medium / Review Required)**: Updating persistent knowledge files, creating new task pipelines. Requires notification or asynchronous review.
- **Tier 2 (High / Mandatory Approval)**: Outbound communications (Telegram broadcast, emails), triggering n8n destructive automations, executing external webhooks, writing to shared production systems. **Strictly blocked until Sam approves**.

---

## 7. PostgreSQL Operational Schema Overview

PostgreSQL is the single operational persistence layer. A unified schema tracks all state:

1. **`organizations`**: Master tenant records (`id`, `name`, `slug`, `organization_type: INTERNAL_CORE | CLIENT | VENTURE`, `is_client: BOOLEAN`, `parent_organization_id: FK NULLABLE`, `created_at`, `updated_at`).
2. **`agent_registry`**: Active agents, versioning, capabilities, schemas (`id`, `name`, `capabilities`, `status`).
3. **`tasks`**: Parent goals and instructions initiated by Sam (`id`, `org_id`, `title`, `status`, `created_at`).
4. **`task_assignments`**: Subtasks delegated to specific agents (`id`, `task_id`, `agent_id`, `input_data`, `output_data`, `status`).
5. **`approvals`**: HITL gatekeeper records (`id`, `task_assignment_id`, `action_type`, `payload`, `requesting_agent_id`, `status: PENDING | APPROVED | REJECTED`, `decided_by`, `decided_at`, `rejection_reason`).
   *Note: Approval and rejection decisions are strictly attributable to an identifiable authorized human principal (`decided_by`), verified via web session or authorized Telegram user ID.*
6. **`operational_records`**: Permanent historical knowledge extracted from successful task runs.
7. **`audit_logs`**: Tamper-evident ledger of every system event, model invocation, and human decision.

---

## 8. Integration Architecture

### OpenRouter Model Gateway
- Abstraction layer over LLM calls (`integrations/openrouter/`).
- Implements model tiering:
  - **Reasoning Tier**: High-cognitive synthesis (e.g., deep planning, sermon architecture).
  - **Quality Tier**: General writing, analysis, and nuanced editing.
  - **Fast Tier**: Classification, intent routing, and structured JSON parsing.
- Central token budgeting, retries, and automatic fallback.

### Local n8n Automation Bus
- Integrates with your existing local n8n instance via local webhooks (`http://localhost:5678`).
- Designed without public internet exposure: communication stays strictly within the local host/internal Docker network.
- Used for workflow heavy lifting (scheduled daily routines, email parsing, trigger notifications).

### Telegram Interface Bridge
- Secure polling/webhook bridge running locally (`integrations/telegram/`).
- Allows mobile interaction: voice memo task capture, urgent notification delivery, and one-tap approval buttons for pending HITL requests.

### Future Canva Connector
- Adapter in `integrations/canva/` designed for automated presentation generation, social asset rendering, and brand design alignment.

---

## 9. Security, Privacy & Network Isolation

- **Zero Public Exposure**: The system runs strictly on `localhost` or private virtual networks. Any future remote access will be managed through secure, zero-trust tunnels (e.g., Cloudflare Access) without opening raw inbound ports.
- **Credential Quarantine**: All sensitive variables remain in untracked `.env` files.
- **No SQLite Coexistence**: Eliminates lock contention, file-corruption risks, and decentralized data silos.

---

## 10. Database Persistence, Backup & Disaster Recovery Policy

PostgreSQL serves as the sole operational core. To safeguard system state, organizational memory, and audit history against software anomalies, disk corruption, or hardware failure, the operational database is governed by the following backup and recovery policy:

1. **Daily Automated Logical Backups**: Scheduled daily execution of PostgreSQL's native `pg_dump` utility generating consistent, transactionally coherent logical exports.
2. **Encrypted Backup Archives**: All database dumps are compressed and encrypted at rest (AES-256) before storage.
3. **Quarantined Local Storage**: Local backups are stored in a dedicated root `backups/` directory, which is strictly excluded from Git tracking via `.gitignore`.
4. **Retention Policy**:
   - Rolling **seven (7) daily backups**.
   - Rolling **four (4) weekly backups** captured at week-end.
   - Older snapshots are automatically pruned by a retention manager.
5. **Integrity Verification & Test Restores**: Regular automated verification checking archive checksums and validating restore viability against an isolated test target.
6. **Disaster Recovery & Off-Device Redundancy**:
   - A documented, reproducible restore procedure (`scripts/restore_db.py` or standardized shell procedure).
   - An off-device backup plan (e.g., secondary encrypted cloud mirror or external physical backup volume) to protect against local disk or machine failure.
