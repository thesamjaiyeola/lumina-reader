# Multi-Organization Model & Tenant Partitioning

## 1. Overview

**SAM JAIYEOLA OS** serves multiple independent entities under the leadership of Sam Jaiyeola. To avoid context confusion, brand voice dissonance, and data leakage, the system implements a native **Multi-Organization Tenant Model**.

PostgreSQL serves as the authoritative persistence layer and enforcement engine for tenant isolation and operational access control. Filesystem folders provide structured organization for human-readable knowledge resources.

---

## 2. Organization Directory (Core Founding Entities)

| Tenant ID | Entity Name | Entity Type | Focus & Scope | Knowledge Root |
| :--- | :--- | :--- | :--- | :--- |
| `sam_executive` | **Sam Jaiyeola (Personal & Executive)** | Core / Executive | Personal leadership, investments, speaking engagements, personal brand, high-level governance. | `knowledge/personal/` & `knowledge/organizations/personal_executive/` |
| `unveiled_faces` | **Unveiled Faces International Ministry** | Core / Ministry | Christian ministry, sermon manuscripts, biblical theology, discipleship curriculums, prayer guides. | `knowledge/organizations/unveiled_faces_ministry/` |
| `execution_company` | **The Sam Jaiyeola Execution Company** | Core / Commercial | Executive consulting, management advisory, business architecture, client deliverables, operational playbooks. | `knowledge/organizations/execution_company/` |
| `skillbridge_africa` | **SkillBridge Africa** | Core / Non-Profit | Youth development, workforce acceleration, tech training programs, grant proposals, partnerships. | `knowledge/organizations/skillbridge_africa/` |

---

## 3. Separation Boundaries

### 3.1 Knowledge Separation
- **Personal Knowledge (`knowledge/personal/`)**: Shared baseline containing Sam's universal writing voice, values, decision-making style, and executive principles. Injected as background guidance across all organizations.
- **Organization Knowledge (`knowledge/organizations/<tenant_id>/`)**: Dedicated repositories for each entity. An agent working on a task for `unveiled_faces` cannot access files inside `execution_company` unless a cross-tenant executive task is explicitly flagged by the Chief of Staff.
- **Client Knowledge (`knowledge/organizations/clients/<client_slug>/`)**: Isolated storage for client-specific materials. Client data is strictly partitioned so that no client can ever access another client's files.

### 3.2 Database Record Partitioning
All operational tables in PostgreSQL (`tasks`, `task_assignments`, `approvals`, `operational_records`, `audit_logs`) contain an `organization_id` foreign key referencing the `organizations` table.
- Queries for tasks, history, and metrics must include `WHERE organization_id = :current_org_id` by default.
- Global executive views (for Sam's personal oversight) are enabled via explicit administrative role queries.

### 3.3 Persona & Agent Voice Tuning
Agents automatically adjust their tone and tone guidelines based on the active organization:
- **Ministry**: Reverent, pastorally grounded, biblically rigorous, inspiring, empathetic.
- **Execution Company**: Sharp, commercially disciplined, executive, strategic, outcome-oriented.
- **SkillBridge Africa**: Empowering, developmental, institutional, visionary, partnership-driven.
- **Personal/Executive**: Authentic, thoughtful, decisive, introspective, catalytic.
- **Client Engagements**: Tailored to client brand voice while preserving Execution Company advisory rigor.

---

## 4. Context Assembly Flow

When a task is dispatched to an agent, the **Context Loader** constructs the context window according to this formula:

$$\text{Active Context} = \text{Tier 1 (Personal Heuristics)} + \text{Tier 2 (Target Org Knowledge)} + \text{Target Org History (PostgreSQL)} + \text{Task Payload}$$

This guarantees consistent alignment with Sam's principles while strictly respecting organization-specific boundaries.

---

## 5. External Client & Dynamic Tenant Onboarding

The Sam Jaiyeola Execution Company frequently engages corporate advisory, strategy, and business consulting clients. To support these engagements securely and scalably, SAM JAIYEOLA OS implements a standardized, dynamic client onboarding architecture.

### 5.1 First-Class PostgreSQL Representation
External client organizations are not treated as informal tags; each is created as a first-class tenant record in the `organizations` table in PostgreSQL.

Proposed schema fields for `organizations`:
- `id`: Unique identifier (e.g., UUID or structured slug like `client_acme_corp`).
- `name`: Formal organization display name (e.g., "Acme Corp Strategy Engagement").
- `slug`: URL- and path-safe identifier used for directory mappings (e.g., `acme_corp`).
- `organization_type`: Classification enum (`INTERNAL_CORE`, `CLIENT`, `VENTURE`, `PARTNER`).
- `is_client`: Boolean flag indicating third-party client status (`true` for client engagements).
- `parent_organization_id`: Nullable foreign key referencing the managing parent organization (for advisory clients, points to `execution_company`).
- `status`: Lifecycle state (`ACTIVE`, `PAUSED`, `ARCHIVED`).
- `created_at`, `updated_at`: Audit timestamps.

### 5.2 Relationship Between Execution Company and Clients
- **Parent-Child Operational Hierarchy**: The Sam Jaiyeola Execution Company acts as the managing umbrella entity (`parent_organization_id`) for advisory clients.
- **Methodology Sharing without Data Bleed**: Client-specific agents receive:
  1. Authorized client-specific context from `knowledge/organizations/clients/<client_slug>/`.
  2. Approved, reusable execution methodologies, delivery playbooks, and assessment frameworks from `execution_company`.
  3. Client-specific historical records from PostgreSQL.
- **Complete Client Isolation**: One client's confidential information, strategic plans, financials, and deliverables must **never** be accessible to another client or exposed outside that client's context boundary. Cross-client query execution is blocked at the database and application layer.

### 5.3 Knowledge Directory Convention
Client-specific knowledge resources are organized under:
```text
knowledge/organizations/clients/<client_slug>/
â”œâ”€â”€ briefs/                  # Engagement scope, objectives, and contracts
â”œâ”€â”€ research/                # Client-specific research, data, and notes
â”œâ”€â”€ deliverables/            # Draft and finalized advisory deliverables
â””â”€â”€ context.md               # Client profile, industry, stakeholders, and guidelines
```
*Note: PostgreSQL remains the authoritative source for access control, task records, and approval state machines. Filesystem directories exist strictly to structure readable knowledge assets.*

### 5.4 Dynamic Code-Free Onboarding Workflow
Adding a new external client requires **zero modifications to application source code**:
1. **Database Registration**: Insert a new record into `organizations` with `is_client = true` and `parent_organization_id = 'execution_company'`.
2. **Directory Initialization**: Automatically or administratively provision `knowledge/organizations/clients/<client_slug>/` with starter templates.
3. **Registry Discovery**: The Chief of Staff and dynamic agent registry recognize the new `organization_id` immediately upon database insertion.
4. **Task Execution**: Tasks can be dispatched immediately under the new tenant ID with strict database row-level isolation and scoped context loading.
