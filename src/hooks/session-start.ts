#!/usr/bin/env node
import { buildSnapshot } from '../snapshot/build.js';
import { seedMemoryFiles } from '../capture/ingest.js';
import { detectAgentFromEnv } from '../agents/detect.js';
import { formatSessionStartOutput } from '../agents/registry.js';

const root = process.env.CLAUDE_PROJECT_DIR ?? process.env.GROK_WORKSPACE_ROOT ?? process.cwd();
const agent = detectAgentFromEnv();

seedMemoryFiles(root);
const snapshot = buildSnapshot(root);
const output = formatSessionStartOutput(agent, root, snapshot);

process.stdout.write(output.stdout);