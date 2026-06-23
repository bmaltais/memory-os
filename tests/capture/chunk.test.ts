import { describe, it, expect } from 'vitest';
import { chunkText } from '../../src/capture/chunk.js';

describe('chunkText', () => {
  it('returns one chunk for short text', () => {
    const chunks = chunkText('hello world');
    expect(chunks).toHaveLength(1);
    expect(chunks[0].content).toBe('hello world');
  });
});