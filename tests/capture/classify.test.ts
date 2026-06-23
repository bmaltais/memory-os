import { describe, it, expect } from 'vitest';
import { classifyForShortTerm } from '../../src/capture/classify.js';

describe('classifyForShortTerm', () => {
  it('promotes pricing tier decisions', () => {
    const result = classifyForShortTerm({
      sessionId: 's1',
      userText: 'We decided to introduce a third pricing tier at $37 for the community.',
      assistantText: 'Noted.',
      transcriptPath: '/tmp/t.jsonl',
      timestamp: '2026-06-23T10:00:00Z',
      agent: 'claude',
    });
    expect(result.promote).toBe(true);
    expect(result.facts[0]?.category).toBe('pricing');
  });
});