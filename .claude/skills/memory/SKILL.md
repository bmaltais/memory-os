---
name: memory
description: Recall or search project memory with citations. Use when the user asks what was decided, agreed, remembered, or discussed previously.
---

# Memory Recall

Search durable project memory before guessing.

## Recall

```bash
memory-os recall "<user question>" --synthesize
```

Return the cited answer with source path, line numbers, session ID, and date. If `confidence` is `none`, say you could not find it — do not invent facts.

## Manual capture

If the user says "remember this", confirm the fact will be captured on the next turn via the Stop hook, or run:

```bash
memory-os migrate
```

## Backfill history

```bash
memory-os backfill --agent all --project "${CLAUDE_PROJECT_DIR}"
```

Agents: `claude` (`.claude/projects`), `grok` (`~/.grok/sessions`), or `all`.