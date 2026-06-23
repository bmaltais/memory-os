import { loadConfig } from '../config.js';
import type { ScoredChunk } from './hybrid.js';
import { rerankChunks } from './rerank.js';

export type CitedAnswer = {
  answer: string;
  citations: Array<{
    excerpt: string;
    sourcePath: string;
    lineStart: number;
    lineEnd: number;
    sessionId: string | null;
    createdAt: string;
    author: string;
  }>;
  confidence: 'high' | 'medium' | 'none';
  gaps: string[];
};

export function formatCitedAnswer(
  chunks: ScoredChunk[],
  query: string
): CitedAnswer {
  const config = loadConfig();
  const ranked = rerankChunks(chunks);
  const top = ranked[0];

  if (!top || top.score < config.confidenceThreshold * 0.01) {
    return {
      answer: `I could not find reliable memory about "${query}".`,
      citations: [],
      confidence: 'none',
      gaps: [`No memory chunks matched "${query}" above confidence threshold.`],
    };
  }

  const citations = ranked.slice(0, 3).map((c) => ({
    excerpt: c.content.slice(0, 300),
    sourcePath: c.sourcePath,
    lineStart: c.lineStart,
    lineEnd: c.lineEnd,
    sessionId: c.sessionId,
    createdAt: c.createdAt,
    author: c.author,
  }));

  const confidence: CitedAnswer['confidence'] =
    top.score > 0.05 ? 'high' : top.score > 0.02 ? 'medium' : 'none';

  const answer = [
    `Based on stored memory:`,
    '',
    top.content.slice(0, 600),
    '',
    `Source: ${top.sourcePath} (lines ${top.lineStart}-${top.lineEnd})`,
    `Date: ${top.createdAt}`,
    top.sessionId ? `Session: ${top.sessionId}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    answer,
    citations,
    confidence,
    gaps: confidence === 'none' ? ['Top match score below threshold.'] : [],
  };
}