#!/usr/bin/env node
import { Command } from 'commander';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { openDb, runMigrations, createTestDb } from './db/client.js';
import { buildSnapshot } from './snapshot/build.js';
import { extractTurn } from './capture/extract-turn.js';
import { classifyForShortTerm } from './capture/classify.js';
import { ingestTurn, seedMemoryFiles } from './capture/ingest.js';
import { hybridSearch } from './retrieve/hybrid.js';
import { formatCitedAnswer } from './retrieve/cite.js';
import { backfillProject } from './backfill/sessions.js';
import type { AgentId } from './agents/types.js';

const program = new Command();

program
  .name('memory-os')
  .description('memory-os CLI')
  .version('0.1.0');

program
  .command('migrate')
  .description('Initialize the local SQLite memory database')
  .option('--agent <agent>', 'Agent to initialize for: claude, grok, pi', 'claude')
  .action((opts: { agent: AgentId }) => {
    const root = process.cwd();
    seedMemoryFiles(root, opts.agent);
    const db = openDb(root, opts.agent);
    db.close();
    console.log(`Memory database ready (${opts.agent}).`);
  });

program
  .command('snapshot')
  .description('Print the frozen snapshot bundle')
  .option('--agent <agent>', 'Agent to build snapshot for: claude, grok, pi', 'claude')
  .action((opts: { agent: AgentId }) => {
    seedMemoryFiles(process.cwd(), opts.agent);
    console.log(buildSnapshot(process.cwd(), opts.agent));
  });

program
  .command('capture')
  .description('Capture a turn from Stop-hook JSON file')
  .argument('<json-file>', 'Path to Stop hook stdin JSON')
  .option('--agent <agent>', 'Agent type: claude, grok, pi', 'claude')
  .action((jsonFile: string, opts: { agent: AgentId }) => {
    const root = process.cwd();
    const input = JSON.parse(readFileSync(resolve(jsonFile), 'utf8'));
    
    // Override agent detection with --agent option
    const originalAgent = process.env.CLAUDE_CODE_SESSION_ID;
    if (opts.agent === 'pi') {
      process.env.PI_CODING_AGENT_SESSION_ID = '1';
    } else if (opts.agent === 'grok') {
      process.env.GROK_SESSION_ID = '1';
    } else {
      delete process.env.PI_CODING_AGENT_SESSION_ID;
      delete process.env.GROK_SESSION_ID;
    }
    
    const turn = extractTurn(input);
    
    // Restore original env
    if (originalAgent) {
      process.env.CLAUDE_CODE_SESSION_ID = originalAgent;
    } else {
      delete process.env.CLAUDE_CODE_SESSION_ID;
    }
    
    if (!turn) {
      console.error('No turn extracted.');
      process.exit(1);
    }
    seedMemoryFiles(root, opts.agent);
    const db = openDb(root, opts.agent);
    const result = ingestTurn(db, root, turn, classifyForShortTerm(turn));
    db.close();
    console.log(JSON.stringify(result, null, 2));
  });

program
  .command('recall')
  .description('Search memory and return cited results')
  .argument('<query>', 'Search query')
  .option('--json', 'Output JSON')
  .option('--synthesize', 'Format as cited answer')
  .option('--agent <agent>', 'Agent to search in: claude, grok, pi', 'claude')
  .action((query: string, opts: { json?: boolean; synthesize?: boolean; agent: AgentId }) => {
    const db = openDb(process.cwd(), opts.agent);
    const chunks = hybridSearch(db, query);
    if (opts.synthesize || opts.json) {
      const cited = formatCitedAnswer(chunks, query);
      console.log(JSON.stringify(cited, null, 2));
    } else {
      console.log(JSON.stringify(chunks, null, 2));
    }
    db.close();
  });

program
  .command('backfill')
  .description('Import prior agent session history')
  .option('--project <path>', 'Project directory to backfill')
  .option(
    '--agent <agents>',
    'Comma-separated agents: claude,grok,pi,all (default: all)',
    'all'
  )
  .action((opts: { project?: string; agent: string }) => {
    const root = process.cwd();
    const agents =
      opts.agent === 'all'
        ? (['claude', 'grok', 'pi'] as const)
        : (opts.agent.split(',').map((a) => a.trim()) as AgentId[]);
    const db = openDb(root, agents[0] || 'claude');
    const report = backfillProject(db, root, opts.project, [...agents]);
    db.close();
    console.log(JSON.stringify(report, null, 2));
  });

program.parse();