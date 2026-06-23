import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import type { NormalizedHookInput, SessionStartOutput, SessionTranscript } from './types.js';

export function grokHome(): string {
  return process.env.GROK_HOME ?? join(homedir(), '.grok');
}

export function encodeGrokWorkspacePath(cwd: string): string {
  const absolute = resolve(cwd);
  return encodeURIComponent(absolute);
}

export function grokSessionsDir(cwd: string): string {
  return join(grokHome(), 'sessions', encodeGrokWorkspacePath(cwd));
}

export function resolveGrokTranscript(
  input: NormalizedHookInput
): SessionTranscript | null {
  const candidates = [
    input.transcriptPath,
    join(grokSessionsDir(input.cwd), input.sessionId, 'chat_history.jsonl'),
    join(grokSessionsDir(input.cwd), input.sessionId, 'updates.jsonl'),
  ].filter((p): p is string => !!p);

  for (const path of candidates) {
    if (existsSync(path)) {
      const format = path.endsWith('chat_history.jsonl')
        ? 'grok-chat-history'
        : 'grok-chat-history';
      return { format, path };
    }
  }
  return null;
}

export function listGrokSessionDirs(cwd: string): Array<{ sessionId: string; chatHistory: string }> {
  const base = grokSessionsDir(cwd);
  if (!existsSync(base)) return [];

  return readdirSync(base, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => {
      const chatHistory = join(base, d.name, 'chat_history.jsonl');
      return { sessionId: d.name, chatHistory };
    })
    .filter((s) => existsSync(s.chatHistory));
}

export function syncGrokRulesSnapshot(root: string, snapshot: string): string {
  const rulesDir = resolve(root, '.grok/rules');
  mkdirSync(rulesDir, { recursive: true });
  const path = join(rulesDir, 'memory-snapshot.md');
  const body = [
    '# Memory Snapshot',
    '',
    '_Auto-updated by memory-os on SessionStart. Search long-term memory with `memory-os recall`._',
    '',
    snapshot,
    '',
  ].join('\n');
  writeFileSync(path, body, 'utf8');
  return path;
}

export function formatGrokSessionStartOutput(
  root: string,
  snapshot: string
): SessionStartOutput {
  const rulesPath = syncGrokRulesSnapshot(root, snapshot);
  return {
    stdout: JSON.stringify({
      systemMessage: snapshot,
      hookSpecificOutput: {
        hookEventName: 'SessionStart',
        additionalContext: snapshot,
      },
    }),
    sideEffects: [`wrote ${rulesPath}`],
  };
}