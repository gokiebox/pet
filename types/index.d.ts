export type MascotaState =
  | 'idle' | 'thinking' | 'coding' | 'reading' | 'connecting'
  | 'running' | 'writing' | 'agents' | 'waiting' | 'done'

export type Mood = { state: MascotaState; detail: string }

/** Un subagente, como se lista junto a la mascota. */
export type Mate = { id: string; name: string; color: number; mood: Mood }

declare module 'claude-code' {
  interface PluginState {
    'mascota-viva': { mood: Mood; isHidden: boolean; team: Mate[] }
  }
}
