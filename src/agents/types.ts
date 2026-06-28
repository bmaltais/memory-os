export type AgentId = 'claude' | 'grok' | 'pi';

export type HookEventInput = Record<string, unknown>;

export type NormalizedHookInput = {
  agent: AgentId;
  sessionId: string;
  cwd: string;
  transcriptPath?: string;
};

export type SessionTranscript = {
  format: 'claude-jsonl' | 'grok-chat-history' | 'pi-sessions';
  path: string;
};

export type SessionStartOutput = {
  stdout: string;
  sideEffects: string[];
};