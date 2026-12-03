export type Cache = { expiresAt?: number; ttl: '5m' | '1h'; isWarm: boolean; lastMiss?: string[] }

declare module 'claude-code' {
  interface PluginState {
    'cache-timer': { cache: Shaped<Cache | null>; now: number }
  }
}
