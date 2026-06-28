/**
 * memory-os pi extension
 *
 * Integrates memory-os with the pi coding agent by:
 * 1. Injecting the frozen snapshot via before_agent_start
 * 2. Capturing each turn via turn_end (writes to SQLite + markdown logs)
 *
 * This extension directly imports memory-os library functions.
 * It must be placed in .pi/extensions/ or ~/.pi/agent/extensions/.
 */
import { buildSnapshot } from '../../src/snapshot/build.js';
import { seedMemoryFiles } from '../../src/capture/ingest.js';
import { ingestTurn } from '../../src/capture/ingest.js';
import { classifyForShortTerm } from '../../src/capture/classify.js';
import { openDb } from '../../src/db/client.js';
import type { AgentId } from '../../src/agents/types.js';
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
  pi.on("session_start", async (_event, ctx: ExtensionContext) => {
    seedMemoryFiles(ctx.cwd, 'pi');
    const snapshot = buildSnapshot(ctx.cwd, 'pi');
    pi.sendMessage({
      customType: "memory-os",
      content: snapshot,
      display: true,
    }, { triggerTurn: false });
  });

  pi.on("turn_end", async (event, ctx: ExtensionContext) => {
    const message = event.message;
    if (!message) return;

    // Get user text from previous message
    const entries = ctx.sessionManager.getEntries();
    let userText = '';
    for (let i = entries.length - 1; i >= 0; i--) {
      const entry = entries[i];
      if (entry.type === 'message' && entry.message?.role === 'user') {
        const content = entry.message.content;
        if (typeof content === 'string') {
          userText = content;
        } else if (Array.isArray(content)) {
          userText = content
            .filter((c) => c.type === 'text')
            .map((c) => c.text)
            .join('\n');
        }
        break;
      }
    }

    // Extract assistant text
    const assistantText = message.content
      .filter((c): c is { type: 'text'; text: string } => c.type === 'text')
      .map((c) => c.text)
      .join('\n')
      .trim();

    if (!userText && !assistantText) return;

    const turn = {
      sessionId: ctx.sessionManager.getSessionId() || 'unknown',
      userText,
      assistantText,
      transcriptPath: '(pi-extension)',
      timestamp: new Date().toISOString(),
      agent: 'pi' as AgentId,
    };

    seedMemoryFiles(ctx.cwd, 'pi');
    const db = openDb(ctx.cwd, 'pi');
    try {
      const promotion = classifyForShortTerm(turn);
      ingestTurn(db, ctx.cwd, turn, promotion);
    } finally {
      db.close();
    }
  });
}