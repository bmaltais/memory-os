import { appendFileSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { MemoryDb } from '../db/client.js';
import { loadConfig } from '../config.js';
import { hashEmbed } from '../embed/hash.js';
import type { TurnPayload } from './extract-turn.js';
import type { PromotionResult } from './classify.js';
import { chunkText } from './chunk.js';

export type IngestResult = {
  chunksWritten: number;
  factsPromoted: number;
  logPath: string;
};

function todayLogPath(root: string): string {
  const day = new Date().toISOString().slice(0, 10);
  return resolve(root, `.claude/memory/logs/${day}.md`);
}

function appendDailyLog(root: string, turn: TurnPayload): string {
  const logPath = todayLogPath(root);
  mkdirSync(dirname(logPath), { recursive: true });
  const entry = [
    '',
    `## ${turn.timestamp}`,
    `**Session:** ${turn.sessionId}`,
    '',
    '**User:**',
    turn.userText,
    '',
    '**Assistant:**',
    turn.assistantText,
    '',
  ].join('\n');
  appendFileSync(logPath, entry, 'utf8');

  const todayPtr = resolve(root, '.claude/memory/today.md');
  writeFileSync(
    todayPtr,
    `# Today\n\nLog: \`${logPath}\`\n\nLast updated: ${turn.timestamp}\n`,
    'utf8'
  );
  return logPath;
}

function regenerateMemoryMd(db: MemoryDb, root: string): void {
  const config = loadConfig(root);
  const facts = db
    .prepare(
      `SELECT fact, category, created_at FROM short_term_facts
       WHERE superseded_at IS NULL
       ORDER BY created_at DESC
       LIMIT ?`
    )
    .all(config.shortTermMaxFacts) as Array<{
    fact: string;
    category: string;
    created_at: string;
  }>;

  const lines = [
    '# Short-Term Memory',
    '',
    '_Auto-managed by memory-os. Max 50 facts._',
    '',
    ...facts.map(
      (f) => `- **[${f.category}]** ${f.fact} _(${f.created_at})_`
    ),
    '',
  ];
  const memPath = resolve(root, '.claude/memory/memory.md');
  mkdirSync(dirname(memPath), { recursive: true });
  writeFileSync(memPath, lines.join('\n'), 'utf8');
}

export function ingestTurn(
  db: MemoryDb,
  root: string,
  turn: TurnPayload,
  promotion: PromotionResult
): IngestResult {
  const config = loadConfig(root);
  const logPath = appendDailyLog(root, turn);
  const combined = `User: ${turn.userText}\n\nAssistant: ${turn.assistantText}`;
  const chunks = chunkText(combined, config.chunkTokens, config.chunkOverlap);

  const insert = db.prepare(`
    INSERT INTO memory_chunks
      (id, content, embedding, source_path, line_start, line_end, session_id, author, metadata)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'local', ?)
  `);

  for (const chunk of chunks) {
    const embedding = hashEmbed(chunk.content, config.embeddingDimensions);
    insert.run(
      randomUUID(),
      chunk.content,
      JSON.stringify(embedding),
      logPath,
      chunk.lineStart,
      chunk.lineEnd,
      turn.sessionId,
      JSON.stringify({ agent: turn.agent })
    );
  }

  let factsPromoted = 0;
  if (promotion.promote) {
    const upsert = db.prepare(`
      INSERT INTO short_term_facts (id, fact, category, source_path, session_id, author)
      VALUES (?, ?, ?, ?, ?, 'local')
      ON CONFLICT(id) DO NOTHING
    `);
    for (const { fact, category } of promotion.facts) {
      const existing = db
        .prepare(
          `SELECT id FROM short_term_facts WHERE fact = ? AND superseded_at IS NULL`
        )
        .get(fact) as { id: string } | undefined;
      if (existing) {
        db.prepare(
          `UPDATE short_term_facts SET superseded_at = datetime('now') WHERE id = ?`
        ).run(existing.id);
      }
      upsert.run(randomUUID(), fact, category, logPath, turn.sessionId);
      factsPromoted++;
    }
    regenerateMemoryMd(db, root);
  }

  return { chunksWritten: chunks.length, factsPromoted, logPath };
}

export function seedMemoryFiles(root: string): void {
  const base = resolve(root, '.claude/memory');
  mkdirSync(join(base, 'logs'), { recursive: true });
  const defaults: Record<string, string> = {
    'soul.md': '# Soul\n\nYou are a precise, citation-first assistant.\n',
    'user.md': '# User Context\n\n_Add business context here._\n',
    'memory.md': '# Short-Term Memory\n\n_No facts captured yet._\n',
    'today.md': '# Today\n\n_No activity yet._\n',
  };
  for (const [name, content] of Object.entries(defaults)) {
    const p = join(base, name);
    if (!existsSync(p)) writeFileSync(p, content, 'utf8');
  }
}