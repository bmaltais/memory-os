---
name: memory
description: Recall or search project memory with citations. Use when the user asks what was decided, agreed, remembered, or discussed previously.
---

# Memory Recall

Search durable project memory before guessing. Works across Grok and Claude Code sessions stored by memory-os.

## Recall

```bash
node dist/cli.js recall "<user question>" --synthesize
```

Return the cited answer with source path, line numbers, session ID, and date. If `confidence` is `none`, say you could not find it — do not invent facts.

## Backfill Grok history

```bash
node dist/cli.js backfill --agent grok --project "${GROK_WORKSPACE_ROOT:-.}"
```

## Backfill all agents

```bash
node dist/cli.js backfill --agent all
```