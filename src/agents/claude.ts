import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { NormalizedHookInput, SessionStartOutput, SessionTranscript } from './types.js';

export function encodeClaudeProjectPath(cwd: string): string {
  return '-' + cwd.replace(/\//g, '-');
}

export function claudeProjectsDir(cwd: string): string {
  return join(homedir(), '.claude/projects', encodeClaudeProjectPath(cwd));
}

export function resolveClaudeTranscript(
  input: NormalizedHookInput
): SessionTranscript | null {
  if (input.transcriptPath && existsSync(input.transcriptPath)) {
    return { format: 'claude-jsonl', path: input.transcriptPath };
  }

  const sessionFile = join(
    claudeProjectsDir(input.cwd),
    `${input.sessionId}.jsonl`
  );
  if (existsSync(sessionFile)) {
    return { format: 'claude-jsonl', path: sessionFile };
  }
  return null;
}

export function listClaudeSessionFiles(cwd: string): string[] {
  const dir = claudeProjectsDir(cwd);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.jsonl') && !f.includes('/'))
    .map((f) => join(dir, f));
}

export function formatClaudeSessionStartOutput(snapshot: string): SessionStartOutput {
  return {
    stdout: JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'SessionStart',
        additionalContext: snapshot,
      },
    }),
    sideEffects: [],
  };
}