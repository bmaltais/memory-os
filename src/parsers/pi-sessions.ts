import { readFileSync } from 'node:fs';
import type { TurnPayload } from '../capture/extract-turn.js';

type PiEntry = {
  type?: string;
  id?: string;
  parentId?: string | null;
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

export function parsePiSessionsTurn(
  transcriptPath: string,
  sessionId: string
): TurnPayload | null {
  const lines = readFileSync(transcriptPath, 'utf8').trim().split('\n');
  let lastUser = '';
  let lastAssistant = '';
  let lastTimestamp = new Date().toISOString();

  for (const line of lines) {
    let entry: PiEntry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    if (!entry.message) continue;

    const role = entry.message.role;
    const text = extractText(entry.message.content);
    if (!text.trim()) continue;

    if (role === 'user') {
      lastUser = text;
      if (entry.timestamp) lastTimestamp = entry.timestamp;
    }
    if (role === 'assistant') {
      lastAssistant = text;
      if (entry.timestamp) lastTimestamp = entry.timestamp;
    }
  }

  if (!lastUser && !lastAssistant) return null;
  return {
    sessionId,
    userText: lastUser,
    assistantText: lastAssistant,
    transcriptPath,
    timestamp: lastTimestamp,
    agent: 'pi',
  };
}

export function* iteratePiSessionsTurns(
  transcriptPath: string,
  sessionId: string
): Generator<TurnPayload> {
  const lines = readFileSync(transcriptPath, 'utf8').trim().split('\n');
  let userBuf = '';
  let assistantBuf = '';
  let timestamp = new Date().toISOString();

  for (const line of lines) {
    let entry: PiEntry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    if (!entry.message) continue;

    const role = entry.message.role;
    const text = extractText(entry.message.content);
    if (!text.trim()) continue;
    if (entry.timestamp) timestamp = entry.timestamp;

    if (role === 'user') {
      if (userBuf || assistantBuf) {
        yield {
          sessionId,
          userText: userBuf,
          assistantText: assistantBuf,
          transcriptPath,
          timestamp,
          agent: 'pi',
        };
        userBuf = '';
        assistantBuf = '';
      }
      userBuf = text;
    } else if (role === 'assistant') {
      assistantBuf = text;
      yield {
        sessionId,
        userText: userBuf,
        assistantText: assistantBuf,
        transcriptPath,
        timestamp,
        agent: 'pi',
      };
      userBuf = '';
      assistantBuf = '';
    }
  }

  // flush remaining
  if (userBuf || assistantBuf) {
    yield {
      sessionId,
      userText: userBuf,
      assistantText: assistantBuf,
      transcriptPath,
      timestamp,
      agent: 'pi',
    };
  }
}