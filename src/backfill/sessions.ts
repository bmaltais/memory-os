import type { MemoryDb } from '../db/client.js';
import type { AgentId } from '../agents/types.js';
import { classifyForShortTerm } from '../capture/classify.js';
import { ingestTurn } from '../capture/ingest.js';
import { listBackfillSources } from '../agents/registry.js';
import { iterateClaudeJsonlTurns } from '../parsers/claude-jsonl.js';
import { iterateGrokChatHistoryTurns } from '../parsers/grok-chat-history.js';
import { iteratePiSessionsTurns } from '../parsers/pi-sessions.js';
import type { TurnPayload } from '../capture/extract-turn.js';

export type BackfillReport = {
  agents: AgentId[];
  sessionsProcessed: number;
  turnsIngested: number;
  skipped: number;
  byAgent: Record<AgentId, { sessions: number; turns: number; skipped: number }>;
};

function sessionAlreadyImported(db: MemoryDb, sessionId: string): boolean {
  const row = db
    .prepare(`SELECT id FROM memory_chunks WHERE session_id = ? LIMIT 1`)
    .get(sessionId);
  return !!row;
}

function* iterateTranscriptTurns(
  format: 'claude-jsonl' | 'grok-chat-history' | 'pi-sessions',
  path: string,
  sessionId: string
): Generator<TurnPayload> {
  if (format === 'grok-chat-history') {
    yield* iterateGrokChatHistoryTurns(path, sessionId);
    return;
  }
  if (format === 'pi-sessions') {
    yield* iteratePiSessionsTurns(path, sessionId);
    return;
  }
  yield* iterateClaudeJsonlTurns(path, sessionId);
}

export function backfillProject(
  db: MemoryDb,
  root: string,
  projectPath?: string,
  agents: AgentId[] = ['claude', 'grok']
): BackfillReport {
  const cwd = projectPath ?? root;
  const sources = listBackfillSources(cwd, agents);

  const byAgent: BackfillReport['byAgent'] = {
    claude: { sessions: 0, turns: 0, skipped: 0 },
    grok: { sessions: 0, turns: 0, skipped: 0 },
    pi: { sessions: 0, turns: 0, skipped: 0 },
  };

  let sessionsProcessed = 0;
  let turnsIngested = 0;
  let skipped = 0;

  for (const source of sources) {
    if (sessionAlreadyImported(db, source.sessionId)) {
      skipped++;
      byAgent[source.agent].skipped++;
      continue;
    }

    let turnCount = 0;
    for (const turn of iterateTranscriptTurns(
      source.format,
      source.transcriptPath,
      source.sessionId
    )) {
      ingestTurn(db, root, turn, classifyForShortTerm(turn));
      turnsIngested++;
      turnCount++;
      byAgent[source.agent].turns++;
    }

    if (turnCount > 0) {
      sessionsProcessed++;
      byAgent[source.agent].sessions++;
    }
  }

  return {
    agents,
    sessionsProcessed,
    turnsIngested,
    skipped,
    byAgent,
  };
}