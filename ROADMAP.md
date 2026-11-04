# SAM JAIYEOLA OS - Development Roadmap

This document outlines the six-phase development plan for **SAM JAIYEOLA OS**.
Each phase builds upon the previous phase, moving systematically from architectural foundations to an intelligent, automated, multi-agent operating environment.

---

## Roadmap Summary Matrix

| Phase | Focus Area | Key Deliverables | Status |
| :---: | :--- | :--- | :---: |
| **Phase 1** | **Foundation & Project Scaffolding** | Directory architecture, documentation, security boundaries, Git repository | **ACTIVE** |
| **Phase 2** | **PostgreSQL Core & Knowledge Substrate** | Relational schema, multi-org context loader, vector index design | Upcoming |
| **Phase 3** | **Chief of Staff & HITL Engine** | Dynamic orchestrator, agent registry, application-level approval gate | Upcoming |
| **Phase 4** | **Specialized Agent Fleet** | Domain agent modules (Ministry, Business, Writing, Social Media, etc.) | Upcoming |
| **Phase 5** | **Interface Layer & n8n Automation Bus** | Telegram bot bridge, local Web Dashboard, local n8n connectors | Upcoming |
| **Phase 6** | **Synergy, Hardening & Production Ops** | Inter-agent delegation, comprehensive audit trail, Dockerization | Upcoming |

---

## Phase 1: Foundation & Project Scaffolding (Current Phase)

### Objective
Establish the repository, directory structure, foundational documentation, security guardrails, and coding conventions without introducing operational code, secrets, or dependencies.

### Milestones & Deliverables
- [x] Workspace inspection and confirmation of clean root.
- [x] Git repository initialization (`main` branch).
- [x] Creation of modular directory layout (`core/`, `agents/`, `integrations/`, `knowledge/`, `web/`, `docs/`, `config/`, `scripts/`).
- [x] Comprehensive `.gitignore` protecting secrets, local databases, and temporary caches.
- [x] Safe, documented `.env.example` template without credentials.
- [x] Core documentation set:
  - `README.md`: Project vision and orientation.
  - `ARCHITECTURE.md`: Technical specification, data flows, and schema design.
  - `ROADMAP.md`: Six-phase plan (this document).
  - `DEVELOPMENT_LOG.md`: Work logging and decision records.
  - `AGENTS.md`: Coding standards and safety guidelines for AI collaborators.
  - `docs/architecture/multi_org_model.md`: Multi-organization partitioning spec.
  - `docs/architecture/hitl_specification.md`: Formal HITL gatekeeper specification.
  - `docs/decisions/ADR-001-postgresql-primary-database.md`: Database selection decision record.
- [x] Directory preservation with `.gitkeep`.

### Acceptance Criteria
- Zero code files running external connections.
- Zero secrets or API keys committed or stored.
- Repository structure reflects all approved architectural refinements.

---

## Phase 2: PostgreSQL Core & Knowledge Substrate

### Objective
Provision the PostgreSQL database schema for operational persistence and build the multi-tiered knowledge loading system across all four organizational entities.

### Milestones & Deliverables
- **Operational Database Architecture**:
  - PostgreSQL schema definitions (`organizations`, `agents`, `tasks`, `task_assignments`, `approvals`, `operational_records`, `audit_logs`).
  - Safe, automated database migration scripts in `scripts/migrations/`.
  - Database connection pool manager with health check routines.
  - Automated Backup & Disaster Recovery Subsystem: Daily encrypted logical `pg_dump` backups, local storage in ignored `backups/`, retention manager (7 daily / 4 weekly snapshots), backup integrity verification, and off-device redundancy plan.
- **Knowledge Substrate Implementation**:
  - Context loader module (`core/memory/context_loader.py` or equivalent) capable of assembling Tier 1 (Personal) and Tier 2 (Organizational) context.
  - Initial foundational Markdown files in `knowledge/personal/` (Sam's voice, principles).
  - Multi-org seed files in `knowledge/organizations/` for:
    - `personal_executive`
    - `unveiled_faces_ministry`
    - `execution_company`
    - `skillbridge_africa`
    - Scaffolding for external client knowledge (`knowledge/organizations/clients/`)
  - Base vector indexing design in `knowledge/vectors/` for semantic search retrieval.
- **OpenRouter Client Adapter**:
  - Clean API client wrapper with model tier fallbacks (Reasoning, Quality, Fast) and cost-tracking hooks.

### Acceptance Criteria
- PostgreSQL tables successfully migrate and pass schema integrity tests.
- Knowledge loader accurately retrieves organization-specific context without cross-contamination.
- Automated database backup creation and test restoration procedures are verified and documented.
- Zero SQLite dependencies introduced.

---

## Phase 3: Chief of Staff & HITL Engine

### Objective
Construct the central orchestration brain (Chief of Staff), the dynamic agent registry, and the application-level Human-in-the-Loop approval gatekeeper.

### Milestones & Deliverables
- **Dynamic Agent Registry**:
  - `core/orchestrator/registry.py`: Dynamic agent registration pattern allowing plug-and-play addition of agents without hardcoding.
  - Capability discovery and task routing matrix.
- **Chief of Staff Orchestration Core**:
  - Instruction parser and intent decomposition engine.
  - Structured `TaskAssignment` and `TaskResult` data validation models.
  - Plan execution coordinator and subtask supervisor.
- **Application-Level HITL Engine**:
  - `core/approval/gatekeeper.py`: Permission validator evaluating risk tier (Tier 0, 1, 2).
  - State machine transitions (`PENDING_APPROVAL` $\rightarrow$ `APPROVED` $\rightarrow$ `EXECUTED` / `REJECTED`).
  - Blocking execution mechanism for pending approvals with timeout and fallback logic.

### Acceptance Criteria
- The Chief of Staff successfully breaks a high-level goal into subtasks and assigns them via registry.
- Any simulated Tier 2 action is hard-blocked at the application layer until an explicit approval record is stamped in PostgreSQL.

---

## Phase 4: Specialized Agent Fleet Deployment

### Objective
Implement the specialized domain agents, equipping each with specific system instructions, tool schemas, and output validators.

### Milestones & Deliverables
- **Ministry Agent (`agents/ministry/`)**: Sermon research, scripture analysis, devotional outlines.
- **Business Agent (`agents/business/`)**: Market analysis, commercial proposals, strategy roadmaps.
- **Research Agent (`agents/research/`)**: Web search synthesis, literature reviews, executive briefings.
- **Writing Agent (`agents/writing/`)**: Long-form essays, speechwriting, editorial refinement.
- **Marketing Agent (`agents/marketing/`)**: Campaign strategy, launch blueprints, positioning copy.
- **Social Media Agent (`agents/social_media/`)**: Cross-platform content repurposing, post drafting, scheduling briefs.
- **Product Agent (`agents/product/`)**: Technical PRDs, user journey maps, product architecture specs.
- **Operations Agent (`agents/operations/`)**: Agenda management, task status tracking, daily briefings.

### Acceptance Criteria
- Each agent conforms to the uniform `BaseAgent` contract.
- Each agent responds exclusively within its assigned domain and organizational context.
- Agents return structured deliverables adhering to JSON/Markdown schema validation.

---

## Phase 5: Interface Layer & n8n Automation Bus

### Objective
Deliver the human interaction interfaces (Telegram Bot and Web Dashboard) and connect the system to the local n8n automation engine.

### Milestones & Deliverables
- **Telegram Interface (`integrations/telegram/`)**:
  - Secure webhook/polling bot running locally with strict user ID allowlisting.
  - Voice note ingestion and quick-task creation.
  - Interactive approval notifications with inline `[Approve]` / `[Reject]` buttons.
- **Web Dashboard (`web/`)**:
  - Local browser-based executive control center.
  - Real-time task board (Kanban view of active agent tasks).
  - Pending Approval Queue with side-by-side diffs and impact summaries.
  - Multi-organization knowledge browser and system health metrics.
- **Local n8n Integration (`integrations/n8n/`)**:
  - Webhook dispatchers sending approved triggers to existing local n8n workflows.
  - Incoming webhook listener for n8n scheduled triggers and background alerts.
  - Zero modification to existing external n8n configurations.

### Acceptance Criteria
- Sam can approve a pending action directly from a Telegram message or the Web Dashboard.
- n8n triggers successfully execute actions without public internet exposure.

---

## Phase 6: Multi-Agent Synergy, Hardening & Production Operations

### Objective
Achieve full end-to-end multi-agent execution workflows, containerize the stack with Docker, conduct security audits, and deploy production monitoring.

### Milestones & Deliverables
- **Inter-Agent Workflow Pipelines**:
  - Multi-stage pipelines (e.g., Research Agent $\rightarrow$ Writing Agent $\rightarrow$ Social Media Agent $\rightarrow$ HITL Gate $\rightarrow$ n8n Publish).
- **Canva Integration Connector (`integrations/canva/`)**:
  - Automated slide deck and visual asset rendering briefs.
- **Containerization & Orchestration**:
  - Production `docker-compose.yml` for unified local stack deployment (App + PostgreSQL + Dashboard).
- **Audit Logging & Telemetry**:
  - Complete historical audit trail with full queryability.
  - Token consumption, latency, and cost analytics per organization.
- **System Hardening & Security Audit**:
  - Static code analysis, dependency vulnerability scanning, zero-trust network verification.

### Acceptance Criteria
- Complex cross-agent tasks execute from single input to completed multi-format deliverables.
- Full system can be stood up or torn down cleanly via Docker Compose.
- Complete auditability for all agent actions and human decisions.
