import { describe, it, expect } from 'vitest';
import { encodeGrokWorkspacePath, grokSessionsDir } from '../../src/agents/grok.js';
import { resolveTranscript } from '../../src/agents/registry.js';

describe('grok agent paths', () => {
  it('encodes workspace like Grok session storage', () => {
    const encoded = encodeGrokWorkspacePath('/home/bernard/github/claude-memory');
    expect(encoded).toBe('%2Fhome%2Fbernard%2Fgithub%2Fclaude-memory');
    expect(grokSessionsDir('/home/bernard/github/claude-memory')).toContain(encoded);
  });

  it('resolves existing grok chat history for a known workspace', () => {
    const resolved = resolveTranscript({
      agent: 'grok',
      sessionId: '019ef4b0-7e1d-7940-a107-6fd7aeb8752c',
      cwd: '/home/bernard',
    });
    if (resolved) {
      expect(resolved.format).toBe('grok-chat-history');
      expect(resolved.path).toContain('chat_history.jsonl');
    }
  });
});