declare module 'claude-code' {
  interface PluginState {
    'master-prompt': { isBusy: boolean; previous: string | null }
  }
}

