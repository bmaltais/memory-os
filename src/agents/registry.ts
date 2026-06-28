import type { AgentId, NormalizedHookInput, SessionStartOutput, SessionTranscript } from './types.js';
import {
  formatClaudeSessionStartOutput,
  listClaudeSessionFiles,
  resolveClaudeTranscript,
} from './claude.js';
import {
  formatGrokSessionStartOutput,
  listGrokSessionDirs,
  resolveGrokTranscript,
} from './grok.js';
import {
  formatPiSessionStartOutput,
  listPiSessionFiles,
  resolvePiTranscript,
} from './pi.js';

export function resolveTranscript(
  input: NormalizedHookInput
): SessionTranscript | null {
  if (input.agent === 'grok') return resolveGrokTranscript(input);
  if (input.agent === 'pi') return resolvePiTranscript(input);
  return resolveClaudeTranscript(input);
}

export function formatSessionStartOutput(
  agent: AgentId,
  root: string,
  snapshot: string
): SessionStartOutput {
  if (agent === 'grok') return formatGrokSessionStartOutput(root, snapshot);
  if (agent === 'pi') return formatPiSessionStartOutput(root, snapshot);
  return formatClaudeSessionStartOutput(snapshot);
}

export type BackfillSource = {
  agent: AgentId;
  sessionId: string;
  transcriptPath: string;
  format: SessionTranscript['format'];
};

export function listBackfillSources(
  cwd: string,
  agents: AgentId[]
): BackfillSource[] {
  const sources: BackfillSource[] = [];

  if (agents.includes('claude')) {
    for (const path of listClaudeSessionFiles(cwd)) {
      const sessionId = path.split('/').pop()!.replace('.jsonl', '');
      sources.push({
        agent: 'claude',
        sessionId,
        transcriptPath: path,
        format: 'claude-jsonl',
      });
    }
  }

  if (agents.includes('grok')) {
    for (const session of listGrokSessionDirs(cwd)) {
      sources.push({
        agent: 'grok',
        sessionId: session.sessionId,
        transcriptPath: session.chatHistory,
        format: 'grok-chat-history',
      });
    }
  }

  if (agents.includes('pi')) {
    for (const path of listPiSessionFiles(cwd)) {
      const sessionId = path.split('/').pop()!.replace('.jsonl', '');
      sources.push({
        agent: 'pi',
        sessionId,
        transcriptPath: path,
        format: 'pi-sessions',
      });
    }
  }

  return sources;
}