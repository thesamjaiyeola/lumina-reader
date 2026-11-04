# AGENTS.md - Developer & Agent Operating Instructions

> **Audience**: All AI assistants, coding agents, and human developers contributing to **SAM JAIYEOLA OS**.
> **Mandate**: This document outlines universal project rules, security guardrails, coding conventions, and architectural constraints. Compliance is mandatory.

---

## 1. Project Mission & Identity

**SAM JAIYEOLA OS** is a private, agentic operating system coordinating specialized AI agents alongside Sam Jaiyeola. It handles personal leadership, theological and ministry execution, business consulting, research, writing, marketing, and operations.

The user is **Sam Jaiyeola**, a visionary leader and product builder who leverages AI-assisted coding. All explanations, technical suggestions, and architectural proposals must be presented in clear, accessible, professional languageâ€”focusing on leverage, modularity, and product outcomes rather than unnecessary low-level jargon.

---

## 2. Universal Non-Negotiable Rules

1. **Zero Secret Leakage**:
   - Never commit, display, log, or hardcode API keys, passwords, bearer tokens, or secrets.
   - Use `.env` files for local runtime only.
   - Never remove `.env` from `.gitignore`.
   - When introducing new configurations, document dummy placeholders in `config/.env.example` with clear comments.

2. **No Unsanctioned Service or Software Installation**:
   - Never execute commands that install global system packages or start background system services without explicit user approval.
   - Do not install extraneous dependencies. Maintain a lean dependency footprint.

3. **Protect the Local Environment**:
   - Never expose local ports or services directly to the public internet.
   - Do not modify or overwrite the user's existing local n8n installation (`http://localhost:5678`). Integrate strictly via local webhooks as instructed.

4. **PostgreSQL is the Sole Database**:
   - PostgreSQL is the exclusive operational persistence layer.
   - **Never introduce SQLite** (e.g., `sqlite3`, `.db` files) as a competing or secondary database.

5. **Human Sovereignty & HITL Enforcement**:
   - Human approval for Tier 1 and Tier 2 actions must be enforced through application-level state machine transitions in PostgreSQL.
   - Never bypass approval mechanisms with prompt-level workarounds or implicit bypass flags.

6. **Free and Open-Source Preference**:
   - Prioritize robust, well-maintained FOSS libraries, frameworks, and tools. Avoid vendor lock-in.

---

## 3. Multi-Organization Partitioning Rules

SAM JAIYEOLA OS natively separates operations across four primary organizations:

1. `sam_executive`: **Sam Jaiyeola (Personal & Executive)**
2. `unveiled_faces`: **Unveiled Faces International Ministry**
3. `execution_company`: **The Sam Jaiyeola Execution Company**
4. `skillbridge_africa`: **SkillBridge Africa**

### Rules for Code and Prompts:
- Every task, memory query, operational record, and draft must be explicitly tagged with its `organization_id`.
- Do not bleed context between organizations. For instance, ministry sermons must not be polluted with commercial client deliverables.
- Use the shared personal context (`knowledge/personal/`) solely for Sam's voice, writing style, core convictions, and executive principles across all organizations.

---

## 4. Agent Architecture & Communication Standards

### Dynamic Agent Registry
- The system does **not** hardcode a fixed list of agents in the orchestrator.
- All agents must inherit from a common base contract (`BaseAgent`) and register their schemas, descriptions, and capabilities dynamically with the `AgentRegistry`.

### Structured Delegation Protocol
- Agents must **never** engage in free-form, unconstrained, conversational chat loops with each other.
- All inter-agent work must flow through the **Chief of Staff** using strongly typed contracts:
  1. `TaskAssignment`: Task ID, Organization ID, Agent ID, Typed Input, Context References.
  2. `TaskExecution`: Local execution using domain-specific tools and isolated scratchpad.
  3. `TaskResult`: Deliverable artifact, metadata (tokens, model), and proposed next steps.
  4. `OperationalRecord`: Storage of successful outcomes in PostgreSQL for system memory.

---

## 5. Coding Standards & Engineering Hygiene

1. **Modularity & Single Responsibility**:
   - Keep files focused and under 300â€“400 lines where practical.
   - Separate concerns cleanly: interfaces (`integrations/`), domain logic (`core/`, `agents/`), data storage (`knowledge/`, PostgreSQL), and UI (`web/`).

2. **Strong Typing & Documentation**:
   - Use explicit typing (e.g., Python type hints / Pydantic schemas, or TypeScript interfaces).
   - Document functions and classes with concise, informative docstrings explaining *why* the code exists, not just *what* it does.

3. **Graceful Error Handling & Defensive Design**:
   - Always catch specific exceptions; avoid bare `except:`.
   - Implement exponential backoff and fallback models for external LLM calls through the OpenRouter adapter.

4. **Atomic Git Commits & Clear Logging**:
   - Every significant milestone or feature addition must be logged in `DEVELOPMENT_LOG.md`.
   - Commit messages must be descriptive (e.g., `feat(core): implement dynamic agent registry`).

---

## 6. How to Respond to Sam

- **Be direct, clear, and proactive**: Present solutions with clear trade-offs.
- **Provide high-level context before technical deep dives**: As a product builder, Sam values architectural clarity, operational reliability, and leverage.
- **Ask before modifying external systems**: Always request confirmation before running destructive migrations, installing packages, or modifying configurations.
