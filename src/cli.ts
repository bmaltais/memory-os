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

const program = new Command();

program
  .name('memory-os')
  .description('memory-os CLI')
  .version('0.1.0');

program
  .command('migrate')
  .description('Initialize the local SQLite memory database')
  .action(() => {
    const root = process.cwd();
    seedMemoryFiles(root);
    const db = openDb(root);
    db.close();
    console.log('Memory database ready.');
  });

program
  .command('snapshot')
  .description('Print the frozen snapshot bundle')
  .action(() => {
    seedMemoryFiles(process.cwd());
    console.log(buildSnapshot(process.cwd()));
  });

program
  .command('capture')
  .description('Capture a turn from Stop-hook JSON file')
  .argument('<json-file>', 'Path to Stop hook stdin JSON')
  .action((jsonFile: string) => {
    const root = process.cwd();
    const input = JSON.parse(readFileSync(resolve(jsonFile), 'utf8'));
    const turn = extractTurn(input);
    if (!turn) {
      console.error('No turn extracted.');
      process.exit(1);
    }
    seedMemoryFiles(root);
    const db = openDb(root);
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
  .action((query: string, opts: { json?: boolean; synthesize?: boolean }) => {
    const db = openDb(process.cwd());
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
    'Comma-separated agents: claude,grok,all (default: all)',
    'all'
  )
  .action((opts: { project?: string; agent: string }) => {
    const root = process.cwd();
    const agents =
      opts.agent === 'all'
        ? (['claude', 'grok'] as const)
        : (opts.agent.split(',').map((a) => a.trim()) as Array<'claude' | 'grok'>);
    const db = openDb(root);
    const report = backfillProject(db, root, opts.project, [...agents]);
    db.close();
    console.log(JSON.stringify(report, null, 2));
  });

program.parse();