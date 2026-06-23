export function capText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const marker = '\n\n...[memory snapshot truncated]...\n\n';
  const budget = maxChars - marker.length;
  const shortTermStart = text.indexOf('<short-term>');
  if (shortTermStart === -1) {
    return text.slice(0, budget) + marker;
  }
  const head = text.slice(0, shortTermStart);
  const tail = text.slice(shortTermStart);
  const headBudget = Math.min(head.length, Math.floor(budget * 0.4));
  const tailBudget = budget - headBudget;
  return head.slice(0, headBudget) + marker + tail.slice(0, tailBudget);
}