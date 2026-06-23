import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createTestDb } from '../../src/db/client.js';
import { ingestTurn } from '../../src/capture/ingest.js';
import { classifyForShortTerm } from '../../src/capture/classify.js';
import { hybridSearch } from '../../src/retrieve/hybrid.js';
import { mkdtempSync, rmSync, cpSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { resetConfigCache } from '../../src/config.js';

describe('hybridSearch', () => {
  let db = createTestDb();
  let root = mkdtempSync(join(tmpdir(), 'mem-test-'));

  beforeEach(() => {
    resetConfigCache();
    db = createTestDb();
    root = mkdtempSync(join(tmpdir(), 'mem-test-'));
    const configSrc = resolve(process.cwd(), 'memory.config.json');
    if (existsSync(configSrc)) {
      cpSync(configSrc, join(root, 'memory.config.json'));
    }
    const turn = {
      sessionId: 's1',
      userText: 'We use Stripe for payment processing.',
      assistantText: 'Got it.',
      transcriptPath: '/tmp/t.jsonl',
      timestamp: '2026-06-23T10:00:00Z',
      agent: 'claude',
    };
    ingestTurn(db, root, turn, classifyForShortTerm(turn));
  });

  afterEach(() => {
    db.close();
    rmSync(root, { recursive: true, force: true });
  });

  it('finds payment processing when querying billing', () => {
    const results = hybridSearch(db, 'billing provider payments');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].content.toLowerCase()).toContain('stripe');
  });
});