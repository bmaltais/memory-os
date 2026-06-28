import { appendFileSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { AgentId } from '../agents/types.js';
import type { MemoryDb } from '../db/client.js';
import { resolveDbPath, loadConfig } from '../config.js';
import { hashEmbed } from '../embed/hash.js';
import type { TurnPayload } from './extract-turn.js';
import type { PromotionResult } from './classify.js';
import { chunkText } from './chunk.js';

export type IngestResult = {
  chunksWritten: number;
  factsPromoted: number;
  logPath: string;
};

function todayLogPath(root: string, agent: AgentId): string {
  const subdir = agent === 'grok' ? '.grok/memory' : agent === 'pi' ? '.pi/memory' : '.claude/memory';
  const day = new Date().toISOString().slice(0, 10);
  return resolve(root, `${subdir}/logs/${day}.md`);
}

function appendDailyLog(root: string, turn: TurnPayload, agent: AgentId): string {
  const logPath = todayLogPath(root, agent);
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

  const subdir = agent === 'grok' ? '.grok/memory' : agent === 'pi' ? '.pi/memory' : '.claude/memory';
  const todayPtr = resolve(root, `${subdir}/today.md`);
  writeFileSync(
    todayPtr,
    `# Today\n\nLog: \`${logPath}\`\n\nLast updated: ${turn.timestamp}\n`,
    'utf8'
  );
  return logPath;
}

function regenerateMemoryMd(db: MemoryDb, root: string, agent: AgentId): void {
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
  const subdir = agent === 'grok' ? '.grok/memory' : agent === 'pi' ? '.pi/memory' : '.claude/memory';
  const memPath = resolve(root, `${subdir}/memory.md`);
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
  const agent: AgentId = turn.agent;
  const logPath = appendDailyLog(root, turn, agent);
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
    regenerateMemoryMd(db, root, agent);
  }

  return { chunksWritten: chunks.length, factsPromoted, logPath };
}

export function seedMemoryFiles(root: string, agent: AgentId = 'claude'): void {
  const subdir = agent === 'grok' ? '.grok/memory' : agent === 'pi' ? '.pi/memory' : '.claude/memory';
  const base = resolve(root, subdir);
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