import type { HookEventInput } from '../agents/types.js';
import { normalizeHookInput } from '../agents/detect.js';
import { resolveTranscript } from '../agents/registry.js';
import { parseClaudeJsonlTurn } from '../parsers/claude-jsonl.js';
import { parseGrokChatHistoryTurn } from '../parsers/grok-chat-history.js';
import { parsePiSessionsTurn } from '../parsers/pi-sessions.js';
import type { AgentId } from '../agents/types.js';

export type TurnPayload = {
  sessionId: string;
  userText: string;
  assistantText: string;
  transcriptPath: string;
  timestamp: string;
  agent: AgentId;
};

export function extractTurn(input: HookEventInput): TurnPayload | null {
  const normalized = normalizeHookInput(input);
  const transcript = resolveTranscript(normalized);
  if (!transcript) return null;

  if (transcript.format === 'grok-chat-history') {
    return parseGrokChatHistoryTurn(transcript.path, normalized.sessionId);
  }
  if (transcript.format === 'pi-sessions') {
    return parsePiSessionsTurn(transcript.path, normalized.sessionId);
  }
  return parseClaudeJsonlTurn(transcript.path, normalized.sessionId);
}