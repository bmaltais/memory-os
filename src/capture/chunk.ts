export type TextChunk = {
  content: string;
  lineStart: number;
  lineEnd: number;
};

/** ~4 chars per token heuristic */
export function chunkText(
  text: string,
  maxTokens = 500,
  overlapTokens = 50
): TextChunk[] {
  const maxChars = maxTokens * 4;
  const overlapChars = overlapTokens * 4;
  const lines = text.split('\n');
  const chunks: TextChunk[] = [];
  let buf = '';
  let bufStart = 1;
  let lineNo = 0;

  const flush = (endLine: number) => {
    const content = buf.trim();
    if (content) {
      chunks.push({ content, lineStart: bufStart, lineEnd: endLine });
    }
  };

  for (const line of lines) {
    lineNo++;
    if (!buf) bufStart = lineNo;
    const candidate = buf ? `${buf}\n${line}` : line;
    if (candidate.length > maxChars && buf) {
      flush(lineNo - 1);
      const tail = buf.slice(-overlapChars);
      buf = tail ? `${tail}\n${line}` : line;
      bufStart = Math.max(1, lineNo - 3);
    } else {
      buf = candidate;
    }
  }
  if (buf.trim()) flush(lineNo);
  return chunks.length ? chunks : [{ content: text.trim(), lineStart: 1, lineEnd: Math.max(1, lines.length) }];
}