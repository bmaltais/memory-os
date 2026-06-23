import type { MemoryDb } from '../db/client.js';
import { loadConfig } from '../config.js';
import { hashEmbed, cosineSimilarity } from '../embed/hash.js';

export type ScoredChunk = {
  id: string;
  content: string;
  score: number;
  sourcePath: string;
  lineStart: number;
  lineEnd: number;
  sessionId: string | null;
  createdAt: string;
  author: string;
};

type ChunkRow = {
  id: string;
  content: string;
  embedding: string | null;
  source_path: string;
  line_start: number;
  line_end: number;
  session_id: string | null;
  created_at: string;
  author: string;
};

function rrf(rank: number, k = 60): number {
  return 1 / (k + rank);
}

export function hybridSearch(
  db: MemoryDb,
  query: string,
  topK?: number
): ScoredChunk[] {
  const config = loadConfig(process.cwd());
  const limit = topK ?? config.retrievalTopK;
  const queryVec = hashEmbed(query, config.embeddingDimensions);

  const all = db
    .prepare(
      `SELECT id, content, embedding, source_path, line_start, line_end,
              session_id, created_at, author
       FROM memory_chunks`
    )
    .all() as ChunkRow[];

  const vectorRanked = [...all]
    .map((row) => {
      const emb = row.embedding ? (JSON.parse(row.embedding) as number[]) : [];
      return { row, score: cosineSimilarity(queryVec, emb) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 20);

  const ftsQuery = query
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .map((w) => `"${w}"`)
    .join(' OR ');

  let keywordRanked: ChunkRow[] = [];
  if (ftsQuery) {
    try {
      keywordRanked = db
        .prepare(
          `SELECT c.id, c.content, c.embedding, c.source_path, c.line_start,
                  c.line_end, c.session_id, c.created_at, c.author
           FROM memory_chunks_fts f
           JOIN memory_chunks c ON c.rowid = f.rowid
           WHERE memory_chunks_fts MATCH ?
           LIMIT 20`
        )
        .all(ftsQuery) as ChunkRow[];
    } catch {
      keywordRanked = [];
    }
  }

  const scores = new Map<string, { row: ChunkRow; score: number }>();

  vectorRanked.forEach(({ row }, i) => {
    const prev = scores.get(row.id)?.score ?? 0;
    scores.set(row.id, { row, score: prev + rrf(i + 1) });
  });
  keywordRanked.forEach((row, i) => {
    const prev = scores.get(row.id)?.score ?? 0;
    scores.set(row.id, { row, score: prev + rrf(i + 1) });
  });

  return [...scores.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ row, score }) => ({
      id: row.id,
      content: row.content,
      score,
      sourcePath: row.source_path,
      lineStart: row.line_start,
      lineEnd: row.line_end,
      sessionId: row.session_id,
      createdAt: row.created_at,
      author: row.author,
    }));
}