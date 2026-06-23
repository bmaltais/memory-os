import type { ScoredChunk } from './hybrid.js';

/** Lightweight rerank: prefer newer chunks on score ties. */
export function rerankChunks(chunks: ScoredChunk[]): ScoredChunk[] {
  return [...chunks].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.createdAt.localeCompare(a.createdAt);
  });
}