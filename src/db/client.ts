import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { AgentId } from '../agents/types.js';
import { resolveDbPath, loadConfig } from '../config.js';
import { SCHEMA_SQL } from './schema.js';

export type MemoryDb = DatabaseSync;

export function createTestDb(): MemoryDb {
  const db = new DatabaseSync(':memory:');
  runMigrations(db);
  return db;
}

export function openDb(root = process.cwd(), agent: AgentId = 'claude'): MemoryDb {
  const config = loadConfig(root);
  const dbPath = resolveDbPath(root, agent);
  mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  runMigrations(db);
  return db;
}

export function runMigrations(db: MemoryDb): void {
  db.exec(SCHEMA_SQL);

  // FTS sync triggers
  const triggerExists = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='trigger' AND name='memory_chunks_ai'"
    )
    .get();
  if (!triggerExists) {
    db.exec(`
      CREATE TRIGGER memory_chunks_ai AFTER INSERT ON memory_chunks BEGIN
        INSERT INTO memory_chunks_fts(rowid, content) VALUES (new.rowid, new.content);
      END;
      CREATE TRIGGER memory_chunks_ad AFTER DELETE ON memory_chunks BEGIN
        INSERT INTO memory_chunks_fts(memory_chunks_fts, rowid, content)
          VALUES('delete', old.rowid, old.content);
      END;
      CREATE TRIGGER memory_chunks_au AFTER UPDATE ON memory_chunks BEGIN
        INSERT INTO memory_chunks_fts(memory_chunks_fts, rowid, content)
          VALUES('delete', old.rowid, old.content);
        INSERT INTO memory_chunks_fts(rowid, content) VALUES (new.rowid, new.content);
      END;
    `);
  }
}

export function tableExists(db: MemoryDb, name: string): boolean {
  const row = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name = ?"
    )
    .get(name) as { name: string } | undefined;
  return !!row;
}