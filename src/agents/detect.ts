import type { AgentId, HookEventInput } from './types.js';

export function detectAgentFromEnv(): AgentId {
  if (process.env.GROK_HOOK_EVENT || process.env.GROK_SESSION_ID) {
    return 'grok';
  }
  if (process.env.PI_CODING_AGENT_SESSION_ID || process.env.PI_CODING_AGENT_DIR) {
    return 'pi';
  }
  return 'claude';
}

export function detectAgentFromHook(input: HookEventInput): AgentId {
  const event = String(
    input.hookEventName ?? input.hook_event_name ?? ''
  ).toLowerCase();
  if (event.includes('grok') || input.workspaceRoot) {
    return 'grok';
  }
  if (process.env.GROK_SESSION_ID) return 'grok';
  if (process.env.PI_CODING_AGENT_SESSION_ID || process.env.PI_CODING_AGENT_DIR) {
    return 'pi';
  }
  return 'claude';
}

export function normalizeHookInput(
  input: HookEventInput,
  agent = detectAgentFromHook(input)
): import('./types.js').NormalizedHookInput {
  const sessionId = String(
    input.session_id ??
      input.sessionId ??
      process.env.GROK_SESSION_ID ??
      process.env.CLAUDE_CODE_SESSION_ID ??
      'unknown'
  );
  const cwd = String(
    input.cwd ??
      input.workspaceRoot ??
      process.env.GROK_WORKSPACE_ROOT ??
      process.env.CLAUDE_PROJECT_DIR ??
      process.cwd()
  );

  return {
    agent,
    sessionId,
    cwd,
    transcriptPath:
      typeof input.transcript_path === 'string'
        ? input.transcript_path
        : typeof input.transcriptPath === 'string'
          ? input.transcriptPath
          : undefined,
  };
}