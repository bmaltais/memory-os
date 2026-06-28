---
name: memory-os
description: Recall or search project memory with citations. Use when the user asks what was decided, agreed, remembered, or discussed previously.
---

# Memory Recall

Search durable project memory before guessing. Works across pi sessions stored by memory-os.

## Recall

```bash
memory-os recall "<user question>" --synthesize
```

Return the cited answer with source path, line numbers, session ID, and date. If `confidence` is `none`, say you could not find it — do not invent facts.

## Backfill pi history

```bash
memory-os backfill --agent pi --project "$(pwd)"
```

## Backfill all agents

```bash
memory-os backfill --agent all
```

## Manual capture

If the user says "remember this", confirm the fact will be captured on the next turn via the Stop hook, or run:

```bash
memory-os migrate --agent pi
```

## Note

The memory-os pi extension automatically captures every turn when running inside pi. The skill above is for manual recall and backfill.