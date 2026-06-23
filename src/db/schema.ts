export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS memory_chunks (
  id            TEXT PRIMARY KEY,
  content       TEXT NOT NULL,
  embedding     TEXT,
  source_path   TEXT NOT NULL,
  line_start    INTEGER NOT NULL,
  line_end      INTEGER NOT NULL,
  session_id    TEXT,
  author        TEXT NOT NULL DEFAULT 'local',
  scope_type    TEXT NOT NULL DEFAULT 'private'
    CHECK (scope_type IN ('system','team','client','private')),
  scope_id      TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  metadata      TEXT NOT NULL DEFAULT '{}'
);

CREATE VIRTUAL TABLE IF NOT EXISTS memory_chunks_fts USING fts5(
  content,
  content='memory_chunks',
  content_rowid='rowid',
  tokenize='porter'
);

CREATE TABLE IF NOT EXISTS short_term_facts (
  id            TEXT PRIMARY KEY,
  fact          TEXT NOT NULL,
  category      TEXT NOT NULL DEFAULT 'decision',
  source_path   TEXT,
  session_id    TEXT,
  author        TEXT NOT NULL DEFAULT 'local',
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  superseded_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_chunks_scope ON memory_chunks(scope_type, scope_id);
CREATE INDEX IF NOT EXISTS idx_chunks_session ON memory_chunks(session_id);
CREATE INDEX IF NOT EXISTS idx_facts_active ON short_term_facts(superseded_at);
`;