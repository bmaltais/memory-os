import { readFileSync } from 'node:fs';
import type { TurnPayload } from '../capture/extract-turn.js';

type GrokRow = {
  type?: string;
  content?: string | Array<{ type?: string; text?: string }>;
};

function grokContentText(
  content: string | Array<{ type?: string; text?: string }> | undefined
): string {
  if (!content) return '';
  if (typeof content === 'string') return content;
  return content
    .filter((p) => p.type === 'text' && p.text)
    .map((p) => p.text!)
    .join('\n');
}

export function extractGrokUserText(text: string): string {
  const query = text.match(/<user_query>\s*([\s\S]*?)\s*<\/user_query>/i);
  if (query) return query[1].trim();
  if (
    text.includes('<system-reminder>') ||
    text.includes('<user_info>') ||
    text.includes('<agent_skills>') ||
    text.includes('<local-command-caveat>')
  ) {
    return '';
  }
  return text.trim();
}

export function parseGrokChatHistoryTurn(
  transcriptPath: string,
  sessionId: string
): TurnPayload | null {
  const lines = readFileSync(transcriptPath, 'utf8').trim().split('\n');
  let lastUser = '';
  let lastAssistant = '';

  for (const line of lines) {
    let row: GrokRow;
    try {
      row = JSON.parse(line);
    } catch {
      continue;
    }
    if (row.type === 'user') {
      const text = extractGrokUserText(grokContentText(row.content));
      if (text) lastUser = text;
    }
    if (row.type === 'assistant') {
      const text = grokContentText(row.content).trim();
      if (text) lastAssistant = text;
    }
  }

  if (!lastUser && !lastAssistant) return null;
  return {
    sessionId,
    userText: lastUser,
    assistantText: lastAssistant,
    transcriptPath,
    timestamp: new Date().toISOString(),
    agent: 'grok',
  };
}

export function* iterateGrokChatHistoryTurns(
  transcriptPath: string,
  sessionId: string
): Generator<TurnPayload> {
  const lines = readFileSync(transcriptPath, 'utf8').trim().split('\n');
  let userBuf = '';
  let assistantBuf = '';

  for (const line of lines) {
    let row: GrokRow;
    try {
      row = JSON.parse(line);
    } catch {
      continue;
    }
    if (row.type === 'user') {
      const text = extractGrokUserText(grokContentText(row.content));
      if (!text) continue;
      if (userBuf || assistantBuf) {
        yield {
          sessionId,
          userText: userBuf,
          assistantText: assistantBuf,
          transcriptPath,
          timestamp: new Date().toISOString(),
          agent: 'grok',
        };
        userBuf = '';
        assistantBuf = '';
      }
      userBuf = text;
    }
    if (row.type === 'assistant') {
      const text = grokContentText(row.content).trim();
      if (!text) continue;
      assistantBuf = text;
      yield {
        sessionId,
        userText: userBuf,
        assistantText: assistantBuf,
        transcriptPath,
        timestamp: new Date().toISOString(),
        agent: 'grok',
      };
      userBuf = '';
      assistantBuf = '';
    }
  }
}