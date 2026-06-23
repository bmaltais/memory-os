# memory-os — Memory Reference

> **Source:** Video transcript — *Claude Code Agentic OS… It Remembers Everything*  
> **Duration:** ~15:08  
> **Purpose:** Blueprint for building **memory-os** — a multi-agent memory system with frozen snapshots, capture hooks, and hybrid recall

---

## Table of Contents

| Chapitre | Titre | Début |
|----------|-------|-------|
| 1 | [It Remembers Everything](#chapitre-1--it-remembers-everything) | `0:00` |
| 2 | [The 4 Pillars of Perfect Memory](#chapitre-2--the-4-pillars-of-perfect-memory) | `0:50` |
| 3 | [Designing Your Custom Memory System](#chapitre-3--designing-your-custom-memory-system) | `4:14` |
| 4 | [What Should Your Memory Include?](#chapitre-4--what-should-your-memory-include) | `6:37` |
| 5 | [Building a Shared Team Brain](#chapitre-5--building-a-shared-team-brain) | `10:17` |

---

## Chapitre 1 — It Remembers Everything

**`0:00`**

For a tool this good, Claude Code's memory is embarrassingly bad out of the box. Decisions you've already made, context you've explained before, and work you've already done — it forgets all of it. After a while, that becomes a tax on every single session you run.

**`0:14`** — And it's a tax on your time.

**`0:19`** — Over the last few months, the speaker tore apart the best memory systems out there: **Hermes**, **GBrain**, **Memarch**, and others — to understand what each does differently.

**`0:27`** — Then rebuilt the best parts inside a custom **agent operating system** with:

- Memory that can find a **six-month-old decision** from a question phrased in completely different words
- Memory that **points to the exact conversation** behind every answer so you can trust it
- Memory that a **whole team can share** — everyone gets what they need, no one sees what they shouldn't

**`0:44`** — By the end of the video, you have the blueprint to build this yourself.

---

## Chapitre 2 — The 4 Pillars of Perfect Memory

**`0:50`**

For a business, "perfect memory" is defined as four specific things — each lifted from a different open-source project that solved that piece better than anything else seen elsewhere.

### Pillar 1 — Citations (inspired by GBrain)

**`0:59`**

When the agent tells you something, it tells you **where that information came from** — not just which file, but the actual conversation context: the exact words used and the date it was agreed.

**`1:13`** — If it doesn't actually know, it says so instead of making it up. Critical for trust — especially when working across a team and the agent may be conveying *others'* decisions, not just your own.

**`1:28`** — This recall-with-citations pattern was inspired by **GBrain**, the project Gary Tan (Y Combinator) built. Highly recommended to study its principles.

### Pillar 2 — Quick Recall of Recent Context (inspired by Hermes)

**`1:36`**

All the latest day-to-day context — pricing, active clients, current decisions — should sit close and accessible to every session.

**`1:51`** — The trick: a **small curated snapshot** that loads silently at session start via a **hook**, but **capped** so it doesn't bloat context and cause context rot.

**`2:04`** — This is the exact **frozen snapshot pattern** from the Hermes agent: a capped amount of key context injected every time you talk to it. Saves loads of time vs. digging through a large database of mostly irrelevant memories — or having no memories at all.

### Pillar 3 — Long-Term Search by Meaning (inspired by Memarch)

**`2:21`**

Something agreed on 6 months ago, buried in a meeting transcript, should come back when relevant — not because you searched for the exact words, but because you asked about something **similar** and the agent recognized the context as important.

**`2:37`** — This is **semantic search**. The approach comes from vector databases generally; in agent memory frameworks it's used heavily by projects including **Memarch**.

**`2:51`** — The idea:

1. Split up all conversations
2. Summarize them or keep them word-for-word
3. Chunk them
4. Turn them into vectors searchable by meaning
5. Optionally pair with **hybrid keyword search**

**`3:08`** — Example: searching "payment processing" also finds things with no keyword match like **Stripe**, because the system understands the context behind both.

### Pillar 4 — Scoped Access Across Clients and Team (inspired by GBrain)

**`3:24`**

Work with one client and another client must be **totally isolated**. Same across projects. When you bring a teammate in, they see **their** clients and only their clients. The memory knows who's asking — all access to the shared brain is **scoped**.

**`3:42`** — GBrain's **company brain** idea: one shared brain, every memory tagged by who owns it, every query filtered by the person asking.

### Summary — The Four Pillars Combined

**`3:49`**

| Pillar | Source |
|--------|--------|
| Citations | GBrain |
| Memory injection (frozen snapshot) | Hermes |
| Search by meaning | Memarch |
| Team scoping | GBrain |

**`4:06`** — Before showing the implementation, the video explains why Claude Code out of the box is not good enough. Every memory system answers the same three questions…

---

## Chapitre 3 — Designing Your Custom Memory System

**`4:14`**

Every memory system answers three questions:

1. **Where and how does it store** what you tell it?
2. **What does it inject** into short-term context when you start a new session?
3. **How does it recall** the right thing when you ask for it?

**`4:29`** — Claude Code is weak at all three out of the box.

### Storage

**`4:37`**

Claude Code has an **automemory** function — notes Claude writes itself based on corrections and preferences. But it only saves odd things it decides matter. You don't capture much.

**`4:50`** — Example: in a repo running for months, the automemory folder contains literally **two files**:

- An index file, `memory.md`, with **one** reference point for one specific project
- Effectively one single project recorded

**`5:06`** — Unless you explicitly say "please remember this fact," it barely captures anything. Hard to recall what was never saved.

### Injection

**`5:21`**

On session open, Claude Code loads `CLAUDE.md` and very little else. It loads automemory / `memory.md`, but since almost nothing is captured, it's effectively useless.

**`5:37`** — No curated snapshot of:

- What actually matters about this business
- Brand context
- Recent important memories

**`5:45`** — Very manual — you must inject that context yourself.

### Recall

**`5:54`** — Probably the **biggest gap**. No real search.

If you ask it to recall information, the only options are:

1. Go through the automemory file (which barely has anything)
2. Search specific past conversation sessions — token-heavy, often can't search by meaning, only keyword-ish matching

**`6:10`** — You can use `resume` for previous conversations, but you need the conversation ID or a search term.

**`6:18`** — Questions like *"what did we agree in that client meeting 6 months ago?"* will not come back reliably — often no matches at all.

**`6:32`** — For real clients and projects over months, this is essentially a **dealbreaker**.

---

## Chapitre 4 — What Should Your Memory Include?

**`6:37`**

Because Claude Code is poor out of the box, the speaker assessed open-source and paid options. You need to decide on storage, injection, and recall to pick the right framework for your use case.

### Decision Tree

#### Fork 1 — Storage: Verbatim vs. Summarized

**`7:01`**

Do you need **word-for-word verbatim** recall of all conversations, or are you happy **summarizing** most and recalling key snippets?

| Need | Best options |
|------|--------------|
| Complete verbatim recall | MemPalace, Claude Mem |
| Curated context from every conversation | MemSearch, OpenClaw |

**`7:26`** — These frameworks save conversations and let you rebuild them later from markdown — **fully portable**.

#### Fork 2 — Injection: None, Some, or All

**`7:33`**

At session start, load none, some, or all context?

**`7:41`** — **Do not** load all context (overstuffing `CLAUDE.md` with thousands of lines makes recall harder).

**`7:49`** — Better: the **Hermes frozen snapshot** approach — inject `soul.md`, `user.md`, `memory.md` (curated recent context, not Claude's automemory), plus **daily memory** of today's work. A capped frozen memory injected into every conversation.

#### Fork 3 — Recall: Keyword vs. Meaning

**`8:04`**

How thorough does recall need to be?

- **Hermes** out of the box: keyword search
- **MemSearch**: hybrid vector — search by meaning **and** keyword (e.g., "payment processing" → also finds Stripe)

#### Fork 4 — Delivery: Raw Chunks vs. Synthesized + Cited

**`8:27`**

How are results delivered?

- Pure facts / raw chunks from the vector DB, or
- **Synthesized answer with citations** — source, line read, date — plus admission when it can't find an answer

**`8:44`** — For synthesized + cited delivery, add a layer like **GBrain**: rerank results, write an answer citing exactly where it came from, and **admit gaps**.

**`9:00`** — Features were cherry-picked from different frameworks based on specific use cases. You can install Hermes, MemSearch, etc. off the shelf — but understand how each tackles storage, injection, and recall.

### Implementation Choice — Memarch → PG Lite + PGVector

**`9:16`**

Originally planned **Memarch** for the long-term store. Ended up replacing it with **locally hosted PG Lite + Vector store**, keeping Memarch logic:

- Markdown-first
- Daily logs
- Semantic + keyword hybrid search

**Upgraded to PG Lite + PGVector for three reasons:**

| # | Reason |
|---|--------|
| 1 | **No external dependencies** — runs locally on your PC if you don't need to share |
| 2 | **Works on Windows** — MemSearch was painful on Windows (required cloud account) |
| 3 | **Scoped memory per user** — for team use, set up **Railway Postgres** with row-level security scoping access per user across projects, clients, and other scopes |

**`10:12`** — Critical foundation for team access.

---

## Chapitre 5 — Building a Shared Team Brain

**`10:17`**

### End-to-End Flow (Example)

**`10:25`** — Scenario: you told Claude you've decided to introduce a **third pricing tier** because it lowers the barrier to entry for your community.

#### Step 1 — Stop Hook (after every turn)

**`10:29`** — A **stop hook** activates after every turn:

- Should this be saved into **short-term memory** as a durable fact?
- Regardless, embed it into **long-term searchable memory**

**`10:46`** — Promoted to short-term based on judgment: decision? price change? preference? environment factor you'd want every session?

If yes → written to capped short-term `memory.md`, deduplicating or overwriting existing info.

#### Step 2 — Working Context Injection

**`11:02`** — Claude's working context (context window) loads:

- All short-term memory (frozen snapshot on next session restart)
- Similar to Hermes: **soul**, **user**, **memory**, **today**
- Recent facts injected into working context

#### Step 3 — Long-Term Pipeline (everything, always)

**`11:25`** — Irrespective of short-term promotion, **everything** is filed long-term: chunked, embedded as vectors, searchable later.

**`11:33`** — Later query: *"what did we agree on plans?"* — without mentioning pricing tiers or community — the system can connect relevant context.

#### Step 4 — Three-Tier Retrieval

**`11:47`**

1. **Read short-term context** already in the window
2. If not found → **vector + keyword search** in the database; pull top 5–10 relevant bits
3. **Rerank** to find the best answer; **synthesize + cite**

**`12:17`** — Example response:

> "You agreed a third pricing tier would lower the barrier to entry for your community. It was decided by Simon. The price was $37 starting. I've pulled it from this file, this line, and this date/time. I've also checked other conversations — no new pricing discussions since that day."

Synthesized, cited, honest about gaps — multi-level storage, injection, and recall inside Claude's working context.

### Backfill — Historical Session Import

**`12:56`**

Months of prior sessions sit unregistered. Everything before install is effectively lost.

**`13:11`** — Added capability: ingest **all previous session history** and automatically create long-term and short-term memories from it.

**`13:28`** — Day one of setup, you're **not starting from zero**. Your back catalog becomes your brain — searchable by meaning and cited.

### Team OS (In Development)

**`13:36`**

Fourth part — team operations — not found working properly elsewhere. Built custom logic inspired by GBrain.

**`13:51`** — Foundations in place with PG Lite vector DB; soon Railway-hosted DB. Team OS releasing in coming weeks with scoped access.

#### Principle 1 — Non-Technical Contributors

**`14:05`**

- Key files like **brand context** and `CLAUDE.md` have source of truth in **Notion** or **Google Drive**
- Claude Code handles skills, memory functions — things the team doesn't need to touch
- Everything backed up and version-controlled in **GitHub**

#### Principle 2 — Scoped User Access

**`14:30`**

- **Postgres with row-level security**
- Every row tagged by: `system` | `team` | `client` | `private`
- Every query filtered by who's asking — enforced in the database
- Owner sees everything; junior on a specific client sees their systems, team, that client, and own work — nothing else

**`14:56`** — Every decision and consideration that led to this Agent OS with memory good enough to search by meaning, point to the exact conversation, and cite sources so you can trust it.

**`15:08`** — Plug-and-play one-line install available in the paid community **Agentic Academy** (link in video description).

---

## Quick Reference — Architecture at a Glance

```
┌─────────────────────────────────────────────────────────────────┐
│                     CONVERSATION (every turn)                    │
└────────────────────────────┬────────────────────────────────────┘
                             │
                    ┌────────▼────────┐
                    │   STOP HOOK     │
                    │  (after turn)   │
                    └────────┬────────┘
              ┌──────────────┼──────────────┐
              │              │              │
     ┌────────▼────────┐     │     ┌────────▼────────┐
     │  SHORT-TERM     │     │     │   LONG-TERM     │
     │  memory.md      │     │     │  chunk → embed  │
     │  (capped,       │     │     │  PG Lite /      │
     │   curated)      │     │     │  PGVector       │
     └────────┬────────┘     │     └────────┬────────┘
              │              │              │
     ┌────────▼────────┐     │              │
     │ SESSION START   │     │              │
     │ frozen snapshot │     │              │
     │ soul/user/      │     │              │
     │ memory/today    │     │              │
     └────────┬────────┘     │              │
              │              │              │
              └──────┬───────┴──────────────┘
                     │
            ┌────────▼────────┐
            │   RETRIEVAL     │
            │  1. short-term  │
            │  2. vector+kw   │
            │  3. rerank+cite │
            └─────────────────┘
```

---

## Frameworks Referenced

| Framework | Contribution |
|-----------|--------------|
| **GBrain** (Gary Tan / YC) | Citations, company brain, team scoping, synthesized answers |
| **Hermes** | Frozen snapshot injection, `soul.md` / `user.md` / `memory.md` / daily logs |
| **Memarch** | Semantic + hybrid search, markdown-first, daily logs (logic retained) |
| **MemSearch** | Hybrid vector + keyword recall |
| **MemPalace** | Verbatim conversation recall |
| **Claude Mem** | Verbatim conversation recall |
| **OpenClaw** | Curated context from conversations |

---

## Claude Code Out-of-the-Box Gaps

| Capability | Claude Code default | memory-os |
|------------|--------------------|-----------------|
| Storage | Automemory — sparse, self-selected notes | Full pipeline + promoted short-term |
| Injection | `CLAUDE.md` + nearly empty automemory | Capped frozen snapshot hook |
| Recall | Keyword-ish session search only | 3-tier: snapshot → vector+keyword → rerank+cite |
| Team access | None | Row-level security, scoped by user/client/project |
| History | Lost pre-install | Backfill from session history |

---

## Key Terms

- **Frozen snapshot** — Capped curated context injected silently at every session start
- **Stop hook** — Runs after each turn to decide what to promote to short-term and what to embed long-term
- **Hybrid search** — Vector (semantic) + keyword search combined
- **Row-level security** — Database-enforced filtering so users only see authorized memory rows
- **Context rot** — Degradation of agent performance when too much irrelevant context is loaded