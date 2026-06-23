import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createTestDb, tableExists } from '../../src/db/client.js';

describe('migrate', () => {
  let db: ReturnType<typeof createTestDb>;
  beforeEach(() => {
    db = createTestDb();
  });
  afterEach(() => db.close());

  it('creates memory_chunks table', () => {
    expect(tableExists(db, 'memory_chunks')).toBe(true);
  });

  it('creates short_term_facts table', () => {
    expect(tableExists(db, 'short_term_facts')).toBe(true);
  });
});