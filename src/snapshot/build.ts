import { readFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { loadConfig } from '../config.js';
import { capText } from './cap.js';

function readOptional(root: string, name: string): string {
  const p = resolve(root, '.claude/memory', name);
  return existsSync(p) ? readFileSync(p, 'utf8').trim() : '';
}

export function buildSnapshot(root = process.cwd()): string {
  const config = loadConfig(root);
  const parts = {
    soul: readOptional(root, 'soul.md'),
    user: readOptional(root, 'user.md'),
    shortTerm: readOptional(root, 'memory.md'),
    today: readOptional(root, 'today.md'),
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