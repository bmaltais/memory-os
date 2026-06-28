# memory-os

Multi-agent memory for AI coding assistants. **memory-os** gives Claude Code, Grok, and pi durable, cited, semantic recall — without relying on each agent's built-in memory.

Decisions, pricing, client context, and architecture choices survive across sessions. When you ask *"what did we decide about pricing?"* in completely different words six months later, memory-os finds the answer and points to the exact conversation behind it. If it doesn't know, it says so.

## What you get

| Capability | Description |
|------------|-------------|
| **Frozen snapshot** | A capped context bundle injected at session start (`soul`, `user`, short-term facts, today's log) |
| **Automatic capture** | Every turn saved to markdown logs + SQLite after each turn completes |
| **Hybrid recall** | FTS5 keyword search + hash embeddings, fused and reranked |
| **Citations** | Answers include source path, line numbers, session ID, and date |
| **Honesty** | Returns `confidence: "none"` when nothing scores above threshold — no fabrication |
| **Backfill** | Import prior Claude Code (`.jsonl`), Grok (`chat_history.jsonl`), and pi (session JSONL) sessions |

Team scoping via Postgres RLS is planned (Phase 6). Solo mode runs fully local with zero cloud dependencies.

## How it works

```mermaid
flowchart LR
  subgraph session_start [SessionStart hook]
    A[Build snapshot] --> B[Cap to 32 KB]
    B --> C[Inject into agent context]
  end

  subgraph turn [Each turn]
    D[User + assistant exchange] --> E[Stop hook]
    E --> F[Classify + chunk]
    F --> G[Markdown log]
    F --> H[SQLite + embeddings]
  end

  subgraph recall [On demand]
    I["memory-os recall"] --> J[Hybrid search]
    J --> K[Cited answer]
  end

  session_start --> turn
  H --> recall
```

**Three tiers of retrieval:**

1. **Frozen snapshot** — recent facts already in context at session start
2. **Short-term file** — agent-specific memory (`.claude/memory/memory.md`, `.grok/memory/memory.md`, or `.pi/memory/memory.md`) (max 50 promoted facts)
3. **Long-term search** — semantic + keyword search over chunked conversation history

## Requirements

- Node.js 22+
- SQLite via `node:sqlite` (experimental; Node may emit a warning)

## Quick start

```bash
git clone <repo-url> my-project
cd my-project
npm install
npm run build
memory-os migrate
```

`migrate` seeds memory files under the agent-specific directory and creates the SQLite database.

### Edit your context files

Memory files are agent-scoped. Use the `--agent` flag to specify which agent's context to edit:

| Agent | Path |
|-------|------|
| `claude` | `.claude/memory/soul.md`, `.claude/memory/user.md`, `.claude/memory/memory.md`, `.claude/memory/today.md`, `.claude/memory/logs/YYYY-MM-DD.md` |
| `grok` | `.grok/memory/soul.md`, `.grok/memory/user.md`, `.grok/memory/memory.md`, `.grok/memory/today.md`, `.grok/memory/logs/YYYY-MM-DD.md` |
| `pi` | `.pi/memory/soul.md`, `.pi/memory/user.md`, `.pi/memory/memory.md`, `.pi/memory/today.md`, `.pi/memory/logs/YYYY-MM-DD.md` |

### Backfill prior sessions

```bash
memory-os backfill --agent all
```

| Agent | Session source |
|-------|----------------|
| `claude` | `~/.claude/projects/<encoded-path>/*.jsonl` |
| `grok` | `~/.grok/sessions/<encoded-path>/*/chat_history.jsonl` |
| `pi` | `~/.pi/agent/sessions/--<path>--/*.jsonl` |

### Search memory

```bash
memory-os recall "what did we decide about pricing?" --synthesize
```

## Agent setup

memory-os integrates with each agent differently. Claude Code and Grok use shell command hooks; pi uses a TypeScript extension.

### Claude Code

Hooks are wired in `.claude/settings.json`:

- **SessionStart** → injects capped snapshot via `additionalContext`
- **Stop** → captures the turn into logs + database

Shell wrappers live in `.claude/hooks/`:

```bash
.claude/hooks/session-start.sh   # → dist/hooks/session-start.js
.claude/hooks/stop-capture.sh    # → dist/hooks/stop-capture.js
```

The `/memory` skill (`.claude/skills/memory/SKILL.md`) teaches the agent to run `memory-os recall` before guessing.

### Grok

Hooks are wired in `.grok/hooks/memory.json`. On SessionStart, memory-os also writes the snapshot to `.grok/rules/memory-snapshot.md` so Grok picks it up as a workspace rule.

Add your project to trusted hooks:

```bash
echo "$(pwd)" >> ~/.grok/trusted-hook-projects
```

The Grok memory skill lives at `.grok/skills/memory/SKILL.md`.

### Pi

Pi integration uses a TypeScript extension in `.pi/extensions/memory-os.ts`.

The extension:
- Seeds memory files in `.pi/memory/` on session start
- Injects the frozen snapshot as a custom message via `before_agent_start`
- Captures each turn into SQLite + markdown logs via `turn_end`
- Writes a snapshot to `.pi/rules/memory-snapshot.md`

The pi memory skill lives at `.pi/skills/memory-os/SKILL.md`.

To use it, install the extension:

```bash
# Link the project's .pi/extensions into your pi config
ln -s $(pwd)/.pi/extensions ~/.pi/agent/extensions/memory-os
```

Or add it to `~/.pi/agent/settings.json`:

```json
{
  "extensions": ["./path/to/memory-os/.pi/extensions/memory-os.ts"]
}

## CLI reference

| Command | Description |
|---------|-------------|
| `memory-os migrate` | Initialize DB and seed memory files |
| `memory-os snapshot` | Print the frozen snapshot bundle |
| `memory-os capture <json-file>` | Ingest a turn from Stop-hook JSON (debug) |
| `memory-os recall <query>` | Search memory; add `--synthesize` for cited answer |
| `memory-os backfill` | Import prior sessions (`--agent claude,grok,pi,all`) |

Development shorthand:

```bash
npm run dev -- recall "pricing tiers" --synthesize
```

## Configuration

`memory.config.json`:

```json
{
  "snapshotMaxChars": 32000,
  "shortTermMaxFacts": 50,
  "chunkTokens": 500,
  "chunkOverlap": 50,
  "retrievalTopK": 10,
  "confidenceThreshold": 0.72,
  "embeddingDimensions": 384,
  "database": {
    "mode": "local",
    "path": ".claude/memory/brain/memory.db"
  }
}
```

## Project layout

```
memory-os/
├── src/                  # TypeScript source
│   ├── cli.ts            # CLI entrypoint
│   ├── agents/           # Claude, Grok, and Pi adapters
│   ├── capture/          # Turn extraction, classification, ingest
│   ├── snapshot/         # Frozen snapshot builder
│   ├── retrieve/         # Hybrid search + citations
│   ├── backfill/         # Session history import
│   └── hooks/            # SessionStart + Stop hook scripts
├── .claude/              # Claude Code hooks, skills, memory files
├── .grok/                # Grok hooks, skills, rules
├── .pi/                  # Pi extension and skill
│   ├── extensions/memory-os.ts
│   ├── skills/memory-os/SKILL.md
│   └── rules/
├── memory.config.json
├── memory-os-reference.md
└── docs/plans/2026-06-23-memory-os.md
```

## Development

```bash
npm test        # vitest
npm run build   # compile to dist/
```

Tests cover capture, snapshot capping, hybrid retrieval, agent adapters, and backfill parsers.

## Design reference

The four pillars — citations (GBrain), frozen snapshot (Hermes), semantic search (Memarch), team scoping (GBrain) — are documented in [`memory-os-reference.md`](memory-os-reference.md). The implementation plan is in [`docs/plans/2026-06-23-memory-os.md`](docs/plans/2026-06-23-memory-os.md).
