import { describe, it, expect } from 'vitest';
import { encodePiProjectPath, piSessionsDir } from '../../src/agents/pi.js';
import { resolveTranscript } from '../../src/agents/registry.js';

describe('pi agent paths', () => {
  it('encodes project path like pi session storage', () => {
    const encoded = encodePiProjectPath('/home/bernard/github/memory-os');
    expect(encoded).toBe('--home-bernard-github-memory-os--');
    expect(piSessionsDir('/home/bernard/github/memory-os')).toContain(encoded);
  });

  it('resolves existing pi session for a known project', () => {
    const resolved = resolveTranscript({
      agent: 'pi',
      sessionId: '019e330b-a110-731b-9b97-e824766fd696',
      cwd: '/home/bernard/github/scion',
    });
    expect(resolved?.format).toBe('pi-sessions');
    expect(resolved?.path).toContain('.jsonl');
  });
});