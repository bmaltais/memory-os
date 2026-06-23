import { describe, it, expect } from 'vitest';
import { capText } from '../../src/snapshot/cap.js';

describe('capText', () => {
  it('truncates text over max chars', () => {
    const out = capText('a'.repeat(100), 50);
    expect(out.length).toBeLessThanOrEqual(50);
    expect(out).toContain('truncated');
  });
});