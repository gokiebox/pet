import type { Mate, Mood } from '../types'
import { TEAM_COLORS } from './sprites'
import type { Mini } from './sprites'

const HOLD = 10
const LEAVE_AFTER = 40

type Member = Mate & { pending: Mood | null; since: number; born: number; isListed: boolean }

/** Los subagentes vivos y lo que hace cada uno. No toca `$`: quien la usa publica los cambios. */
export class Team {
  private members: Member[] = []
  /** Nombres de los que ya se fueron: un agente puede retomar su trabajo. */
  private names = new Map<string, string>()
  /** Lo que se supo de un agente antes de conocer su nombre. */
  private early = new Map<string, Mood>()
  private now = 0
  isDirty = false

  get size() {
    return this.members.length
  }

  get working() {
    return this.members.filter(m => m.mood.state !== 'done').length
  }

  add(id: string, name: string) {
    this.names.set(id, name)
    if (this.members.some(m => m.id === id)) return
    const color = TEAM_COLORS.find(c => !this.members.some(m => m.color === c)) ?? TEAM_COLORS[this.members.length % TEAM_COLORS.length]!
    const mood = this.early.get(id) ?? { state: 'thinking', detail: '' }
    this.early.delete(id)
    this.members.push({ id, name, color, mood, pending: null, since: this.now, born: this.now, isListed: false })
    this.isDirty = true
  }

  go(id: string, mood: Mood, isNow = false) {
    const m = this.members.find(one => one.id === id)
    if (!m) {
      const name = this.names.get(id)
      if (name !== undefined && mood.state !== 'done') this.add(id, name)
      else if (name === undefined) this.early.set(id, mood)
      return
    }
    if (m.mood.state === mood.state && m.mood.detail === mood.detail) m.pending = null
    else if (isNow || m.mood.state === mood.state || m.mood.state === 'done' || this.now - m.since >= HOLD) this.set(m, mood)
    else m.pending = mood
  }

  private set(m: Member, mood: Mood) {
    if (m.mood.state !== mood.state) m.since = this.now
    m.mood = mood
    m.pending = null
    this.isDirty = true
  }

  /** Contrasta con la lista del motor: así no queda ninguno trabajando si se detuvo sin avisar. */
  sync(alive: ReadonlyMap<string, boolean>) {
    for (const m of this.members) {
      const isAlive = alive.get(m.id)
      if (isAlive) m.isListed = true
      else if (m.mood.state !== 'done' && (isAlive === false || m.isListed)) this.set(m, { state: 'done', detail: '' })
    }
  }

  tick() {
    this.now += 1
    for (const m of this.members) if (m.pending && this.now - m.since >= HOLD) this.set(m, m.pending)
    const rest = this.members.filter(m => m.mood.state !== 'done' || this.now - m.since < LEAVE_AFTER)
    if (rest.length !== this.members.length) {
      this.members = rest
      this.isDirty = true
    }
  }

  list(): Mate[] {
    return this.members.map(({ id, name, color, mood }) => ({ id, name, color, mood }))
  }

  minis(n: number): Mini[] {
    return this.members.slice(0, n).map(m => ({
      color: m.color, state: m.mood.state, frame: this.now - m.since, age: this.now - m.born,
    }))
  }
}
