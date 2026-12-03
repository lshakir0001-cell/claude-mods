export type Window = { kind: string; percentUsed: number; resetsAt?: string }
export type Snapshot = {
  limits: Window[]
  contextPercent?: number
  contextTokens?: number
  contextWindow: number
}

declare module 'claude-code' {
  interface PluginState {
    'usage-monitor': { snapshot: Shaped<Snapshot | null>; now: number }
  }
}
