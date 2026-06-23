import type { TurnPayload } from './extract-turn.js';

export type FactCategory =
  | 'decision'
  | 'preference'
  | 'pricing'
  | 'client'
  | 'env';

export type PromotionResult = {
  promote: boolean;
  facts: Array<{ fact: string; category: FactCategory }>;
};

const RULES: Array<{ pattern: RegExp; category: FactCategory }> = [
  { pattern: /\b(pricing|price|tier|\$\d+)/i, category: 'pricing' },
  { pattern: /\b(decided|agreed|decision)\b/i, category: 'decision' },
  { pattern: /\b(client|customer)\b/i, category: 'client' },
  { pattern: /\b(prefer|preference|always|never)\b/i, category: 'preference' },
  { pattern: /\b(environment|env var|config)\b/i, category: 'env' },
];

export function classifyForShortTerm(turn: TurnPayload): PromotionResult {
  const combined = `${turn.userText}\n${turn.assistantText}`.trim();
  if (!combined) return { promote: false, facts: [] };

  const facts: Array<{ fact: string; category: FactCategory }> = [];

  for (const line of combined.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.length < 12) continue;
    for (const rule of RULES) {
      if (rule.pattern.test(trimmed)) {
        facts.push({ fact: trimmed.slice(0, 500), category: rule.category });
        break;
      }
    }
    if (facts.length >= 3) break;
  }

  return { promote: facts.length > 0, facts };
}