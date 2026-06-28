import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import type { AgentId } from './agents/types.js';

const ConfigSchema = z.object({
  snapshotMaxChars: z.number().default(32_000),
  shortTermMaxFacts: z.number().default(50),
  chunkTokens: z.number().default(500),
  chunkOverlap: z.number().default(50),
  retrievalTopK: z.number().default(10),
  confidenceThreshold: z.number().default(0.72),
  embeddingDimensions: z.number().default(384),
  database: z
    .object({
      mode: z.enum(['local', 'remote']).default('local'),
      path: z.string().default('.claude/memory/brain/memory.db'),
    })
    .default({ mode: 'local', path: '.claude/memory/brain/memory.db' }),
});

export type MemoryConfig = z.infer<typeof ConfigSchema>;

let cached: MemoryConfig | null = null;

/**
 * Returns the database file path for the given agent.
 * Uses the configured path template, substituting agent-specific prefix.
 */
export function resolveDbPath(root: string, agent: AgentId = 'claude'): string {
  const config = loadConfig(root);
  let basePath = config.database.path;

  // Swap the agent-specific prefix in the path.
  if (agent === 'pi') {
    basePath = basePath.replace(/\.claude\/memory/, '.pi/memory');
  } else if (agent === 'grok') {
    basePath = basePath.replace(/\.claude\/memory/, '.grok/memory');
  }

  return resolve(root, basePath);
}

export function loadConfig(root = process.cwd()): MemoryConfig {
  if (cached) return cached;
  const configPath = resolve(root, 'memory.config.json');
  const raw = existsSync(configPath)
    ? JSON.parse(readFileSync(configPath, 'utf8'))
    : {};
  cached = ConfigSchema.parse(raw);
  return cached;
}

export function resetConfigCache(): void {
  cached = null;
}