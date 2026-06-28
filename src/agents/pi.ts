import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { NormalizedHookInput, SessionStartOutput, SessionTranscript } from './types.js';

/**
 * Pi stores sessions under ~/.pi/agent/sessions/--<path>--/<timestamp>_<uuid>.jsonl
 * where <path> is the cwd with / replaced by - and wrapped in --...--.
 */
export function encodePiProjectPath(cwd: string): string {
  // Pi wraps the path (with / replaced by -) in --...--
  // e.g. /home/bernard → --home-bernard--
  const stripped = cwd.startsWith('/') ? cwd.slice(1) : cwd;
  return '--' + stripped.replace(/\//g, '-') + '--';
}

export function piSessionsDir(cwd: string): string {
  return join(homedir(), '.pi', 'agent', 'sessions', encodePiProjectPath(cwd));
}

export function resolvePiTranscript(
  input: NormalizedHookInput
): SessionTranscript | null {
  // Try exact path first
  if (input.transcriptPath && existsSync(input.transcriptPath)) {
    return { format: 'pi-sessions', path: input.transcriptPath };
  }

  const sessionDir = piSessionsDir(input.cwd);
  if (!existsSync(sessionDir)) return null;

  // Pi session files are named <timestamp>_<uuid>.jsonl
  // Search for a file whose name contains the sessionId
  const files = readdirSync(sessionDir).filter((f) =>
    f.endsWith('.jsonl') && f.includes(input.sessionId)
  );

  for (const file of files) {
    const path = join(sessionDir, file);
    if (existsSync(path)) {
      return { format: 'pi-sessions', path };
    }
  }
  return null;
}

export function listPiSessionFiles(cwd: string): string[] {
  const dir = piSessionsDir(cwd);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f: string) => f.endsWith('.jsonl'));
}

export function syncPiRulesSnapshot(root: string, snapshot: string): SessionStartOutput {
  const rulesDir = join(root, '.pi', 'rules');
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
  return {
    stdout: JSON.stringify({
      systemMessage: snapshot,
      hookSpecificOutput: {
        hookEventName: 'SessionStart',
        additionalContext: snapshot,
      },
    }),
    sideEffects: [`wrote ${path}`],
  };
}

export function formatPiSessionStartOutput(
  root: string,
  snapshot: string
): SessionStartOutput {
  const rulesPath = join(root, '.pi', 'rules', 'memory-snapshot.md');
  try {
    syncPiRulesSnapshot(root, snapshot);
  } catch {
    // best-effort rules file
  }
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

export function piMemoryDir(root: string): string {
  return join(root, '.pi', 'memory');
}

export function piSkillPath(): string {
  return join(homedir(), '.pi', 'agent', 'skills', 'memory-os');
}