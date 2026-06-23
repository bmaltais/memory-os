import { readFileSync } from 'node:fs';
import type { TurnPayload } from '../capture/extract-turn.js';

type JsonlRow = {
  type?: string;
  isMeta?: boolean;
  isSidechain?: boolean;
  timestamp?: string;
  message?: {
    role?: string;
    content?: string | Array<{ type?: string; text?: string }>;
  };
};

function extractText(
  content: string | Array<{ type?: string; text?: string }> | undefined
): string {
  if (!content) return '';
  if (typeof content === 'string') return content;
  return content
    .filter((p) => p.type === 'text' && p.text)
    .map((p) => p.text!)
    .join('\n');
}

function isConversationRow(row: JsonlRow): boolean {
  if (row.isMeta || row.isSidechain) return false;
  if (row.type !== 'user' && row.type !== 'assistant') return false;
  if (!row.message?.role) return false;
  const text = extractText(row.message.content);
  if (!text.trim()) return false;
  if (text.includes('<local-command-caveat>')) return false;
  if (text.startsWith('<command-name>')) return false;
  return true;
}

export function parseClaudeJsonlTurn(
  transcriptPath: string,
  sessionId: string
): TurnPayload | null {
  const lines = readFileSync(transcriptPath, 'utf8').trim().split('\n');
  let lastUser = '';
  let lastAssistant = '';
  let lastTimestamp = new Date().toISOString();

  for (const line of lines) {
    let row: JsonlRow;
    try {
      row = JSON.parse(line);
    } catch {
      continue;
    }
    if (!isConversationRow(row)) continue;
    const text = extractText(row.message?.content);
    if (row.message?.role === 'user' || row.type === 'user') {
      lastUser = text;
      if (row.timestamp) lastTimestamp = row.timestamp;
    }
    if (row.message?.role === 'assistant' || row.type === 'assistant') {
      lastAssistant = text;
      if (row.timestamp) lastTimestamp = row.timestamp;
    }
  }

  if (!lastUser && !lastAssistant) return null;
  return {
    sessionId,
    userText: lastUser,
    assistantText: lastAssistant,
    transcriptPath,
    timestamp: lastTimestamp,
    agent: 'claude',
  };
}

export function* iterateClaudeJsonlTurns(
  transcriptPath: string,
  sessionId: string
): Generator<TurnPayload> {
  const lines = readFileSync(transcriptPath, 'utf8').trim().split('\n');
  let userBuf = '';
  let assistantBuf = '';
  let timestamp = new Date().toISOString();

  for (const line of lines) {
    let row: JsonlRow;
    try {
      row = JSON.parse(line);
    } catch {
      continue;
    }
    if (row.isMeta || row.isSidechain) continue;
    if (row.type !== 'user' && row.type !== 'assistant') continue;
    const text = extractText(row.message?.content);
    if (!text.trim()) continue;
    if (row.timestamp) timestamp = row.timestamp;
    if (row.type === 'user') {
      if (userBuf || assistantBuf) {
        yield {
          sessionId,
          userText: userBuf,
          assistantText: assistantBuf,
          transcriptPath,
          timestamp,
          agent: 'claude',
        };
        userBuf = '';
        assistantBuf = '';
      }
      userBuf = text;
    } else {
      assistantBuf = text;
      yield {
        sessionId,
        userText: userBuf,
        assistantText: assistantBuf,
        transcriptPath,
        timestamp,
        agent: 'claude',
      };
      userBuf = '';
      assistantBuf = '';
    }
  }
}