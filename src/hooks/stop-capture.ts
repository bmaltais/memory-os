#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { openDb } from '../db/client.js';
import { extractTurn } from '../capture/extract-turn.js';
import { classifyForShortTerm } from '../capture/classify.js';
import { ingestTurn, seedMemoryFiles } from '../capture/ingest.js';

async function main(): Promise<void> {
  const root =
    process.env.CLAUDE_PROJECT_DIR ??
    process.env.GROK_WORKSPACE_ROOT ??
    process.cwd();
  const stdin = readFileSync(0, 'utf8');
  if (!stdin.trim()) process.exit(0);

  let input: Record<string, unknown>;
  try {
    input = JSON.parse(stdin);
  } catch {
    process.exit(0);
  }

  const turn = extractTurn(input);
  if (!turn) process.exit(0);

  const agent = turn.agent;

  seedMemoryFiles(root, agent);
  const db = openDb(root, agent);
  try {
    const promotion = classifyForShortTerm(turn);
    ingestTurn(db, root, turn, promotion);
  } finally {
    db.close();
  }
  process.exit(0);
}

main().catch(() => process.exit(0));