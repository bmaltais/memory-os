export type AgentId = 'claude' | 'grok';

export type HookEventInput = Record<string, unknown>;

export type NormalizedHookInput = {
  agent: AgentId;
  sessionId: string;
  cwd: string;
  transcriptPath?: string;
};

export type SessionTranscript = {
  format: 'claude-jsonl' | 'grok-chat-history';
  path: string;
};

export type SessionStartOutput = {
  stdout: string;
  sideEffects: string[];
};