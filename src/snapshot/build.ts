import { readFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import type { AgentId } from '../agents/types.js';
import { loadConfig } from '../config.js';
import { capText } from './cap.js';

const MEMORY_SUBDIR: Record<AgentId, string> = {
  claude: '.claude/memory',
  grok: '.grok/memory',
  pi: '.pi/memory',
};

function readOptional(root: string, agent: AgentId, name: string): string {
  const p = resolve(root, MEMORY_SUBDIR[agent], name);
  return existsSync(p) ? readFileSync(p, 'utf8').trim() : '';
}

export function memoryDirForAgent(agent: AgentId, root: string): string {
  return resolve(root, MEMORY_SUBDIR[agent]);
}

export function buildSnapshot(root = process.cwd(), agent: AgentId = 'claude'): string {
  const config = loadConfig(root);
  const parts = {
    soul: readOptional(root, agent, 'soul.md'),
    user: readOptional(root, agent, 'user.md'),
    shortTerm: readOptional(root, agent, 'memory.md'),
    today: readOptional(root, agent, 'today.md'),
  };

  const xml = [
    '<memory-snapshot version="1">',
    `<soul>\n${parts.soul}\n</soul>`,
    `<user>\n${parts.user}\n</user>`,
    `<short-term>\n${parts.shortTerm}\n</short-term>`,
    `<today>\n${parts.today}\n</today>`,
    '</memory-snapshot>',
  ].join('\n');

  return capText(xml, config.snapshotMaxChars);
}