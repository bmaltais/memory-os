import { describe, it, expect } from 'vitest';
import {
  extractGrokUserText,
  parseGrokChatHistoryTurn,
} from '../../src/parsers/grok-chat-history.js';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

describe('grok chat history parser', () => {
  it('extracts user_query from wrapped content', () => {
    const text = extractGrokUserText(
      '<user_info>...</user_info>\n<user_query>\nWhat is pricing?\n</user_query>'
    );
    expect(text).toBe('What is pricing?');
  });

  it('parses last user and assistant turn', () => {
    const dir = mkdtempSync(join(tmpdir(), 'grok-parse-'));
    const path = join(dir, 'chat_history.jsonl');
    writeFileSync(
      path,
      [
        '{"type":"user","content":[{"type":"text","text":"<user_query>\\nWe use Stripe for payments\\n</user_query>"}]}',
        '{"type":"assistant","content":"Noted, Stripe for payments."}',
      ].join('\n'),
      'utf8'
    );

    const turn = parseGrokChatHistoryTurn(path, 'sess-1');
    expect(turn?.userText).toContain('Stripe');
    expect(turn?.assistantText).toContain('Noted');
    expect(turn?.agent).toBe('grok');
    rmSync(dir, { recursive: true, force: true });
  });
});