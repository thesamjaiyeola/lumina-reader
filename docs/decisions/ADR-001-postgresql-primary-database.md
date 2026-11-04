# ADR-001: Selection of PostgreSQL as the Exclusive Operational Database

## Status
**ACCEPTED** (2026-11-03)

## Context
SAM JAIYEOLA OS requires a persistent operational data store to manage:
- Multi-organization tenant separation.
- State machines for complex multi-agent task assignments.
- Real-time Human-in-the-Loop (HITL) approval locks.
- Complete, tamper-evident audit logs and telemetry.
- Dynamic agent registry configurations.

A common pattern in prototype AI projects is introducing lightweight embedded databases like SQLite for rapid development, then later migrating to an enterprise database like PostgreSQL.

## Decision
**PostgreSQL is chosen as the sole, authoritative operational database from Phase 1 onward. SQLite is explicitly prohibited from the codebase.**

## Rationale
1. **Concurrency and Worker Scalability**:
   Multi-agent systems execute tasks, update progress, and log telemetry concurrently across multiple background workers and external interfaces (Web Dashboard, Telegram Bot, n8n webhooks). SQLite's file-level locking model introduces database lock errors (`database is locked`) under concurrent write loads.
2. **Elimination of Database Drift**:
   Running SQLite locally and attempting to run PostgreSQL in production creates dual-dialect maintenance burdens, inconsistent migration behaviors, and subtle JSON/type casting bugs. Starting directly with PostgreSQL guarantees dev-prod parity.
3. **Advanced Data Types & Extension Ecosystem**:
   PostgreSQL natively supports JSONB (ideal for dynamic agent schemas and heterogeneous task payloads), powerful indexing (GIN/GiST), row-level security for tenant isolation, and extensions like `pgvector` for semantic search and memory indexing within the same database engine.
4. **Clean Transactional HITL Locks**:
   PostgreSQL provides row-level locking (`SELECT ... FOR UPDATE`), ensuring that approval state transitions are strictly atomic and immune to race conditions.

## Consequences
- **Positive**:
  - Unified operational data layer without fragmentation.
  - Full relational integrity across multi-org entities, tasks, and audit trails.
  - Native JSONB support enables flexible agent payloads without losing relational constraints.
  - Seamless support for vector search via `pgvector` if desired in Phase 2.
- **Negative / Operational Considerations**:
  - Requires a running PostgreSQL instance (via local service or Docker container).
  - Slightly higher initial setup overhead than a zero-config file database, fully mitigated in Phase 2 via automated migration scripts.
