import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'

import type { MascotaState, Mate, Mood } from '../types'
import { classify } from './classify'
import { draw, drawTeam, encode, H, MINI_W, W } from './sprites'
import { Team } from './team'

const REST: Mood = { state: 'idle', detail: '' }
const mood = atom({ plugin: 'mascota-viva', key: 'mood' } as const, REST)
const isHidden = atom({ plugin: 'mascota-viva', key: 'isHidden' } as const, false)
const mates = atom({ plugin: 'mascota-viva', key: 'team' } as const, [] as Mate[])

const FRAME_MS = 120
/** Lo mínimo que se ve una escena: una lectura dura milisegundos y no se notaría. */
const HOLD_FRAMES = 12
const DONE_FRAMES = 45
/** Cada cuánto se contrasta el equipo con la lista de agentes del motor. */
const SYNC_FRAMES = 25
const MAX_MINIS = 5
const TEXT_COLUMNS = 30

const LABELS: Record<MascotaState, { title: string; color: string }> = {
  idle: { title: 'Listo para ayudarte', color: '#9a9a9a' },
  thinking: { title: 'Pensando…', color: '#d97757' },
  coding: { title: 'Programando…', color: '#b48ef0' },
  reading: { title: 'Analizando…', color: '#f5c542' },
  connecting: { title: 'Conectándose…', color: '#5fd7e8' },
  running: { title: 'Ejecutando…', color: '#4ecb71' },
  writing: { title: 'Respondiendo…', color: '#d97757' },
  agents: { title: 'Coordinando agentes…', color: '#3f8fe0' },
  waiting: { title: 'Te necesito un momento', color: '#f5c542' },
  done: { title: '¡Terminé!', color: '#4ecb71' },
}

let shown = REST
let pending: Mood | null = null
let frame = 0
let site: string | null = null
let painted = ''
let timer: Timer | undefined
const team = new Team()
let teamPainted = ''
let teamShown = 0
let clockFrame = 0
/** Hay un turno de la conversación principal en curso. */
let isBusy = false

function show($: EngineInterface, next: Mood) {
  pending = null
  if (next.state !== shown.state) frame = 0
  shown = next
  void update($, mood, () => next).catch(() => {})
}

/** Cambia de escena; si la actual recién empezó, el cambio espera su turno. */
function go($: EngineInterface, next: Mood, now = false) {
  const same = next.state === shown.state && next.detail === shown.detail
  if (same) pending = null
  else if (now || next.state === shown.state || shown.state === 'idle' || shown.state === 'done' || frame >= HOLD_FRAMES) show($, next)
  else pending = next
}

/** Al quedar libre: si aún hay subagentes trabajando, los sigue dirigiendo. */
function rest(): Mood {
  return team.working > 0 ? { state: 'agents', detail: '' } : REST
}

/** Lo que cuenta una pieza de la respuesta, mientras llega. */
function moodOf(chunk: { kind: string; name?: string }): Mood | null {
  if (chunk.kind === 'thinking') return { state: 'thinking', detail: '' }
  if (chunk.kind === 'text') return { state: 'writing', detail: '' }
  // El código se está escribiendo mientras llegan los argumentos.
  if (chunk.kind === 'tool' && /^(Write|Edit|NotebookEdit)$/.test(chunk.name ?? '')) return { state: 'coding', detail: '' }
  return null
}

function publish($: EngineInterface) {
  team.isDirty = false
  const list = team.list()
  void update($, mates, () => list).catch(() => {})
}

async function sync($: EngineInterface) {
  const live = await $.agent.list()
  team.sync(new Map(live.map(a => [a.id, a.status === 'running' || a.status === 'waiting' || a.status === 'pending'])))
}

function tickTeam($: EngineInterface) {
  clockFrame += 1
  if (team.size > 0 && clockFrame % SYNC_FRAMES === 0) void sync($).catch(() => {})
  team.tick()
  if (team.isDirty) publish($)
  if (site === null || teamShown === 0 || team.size < teamShown) return
  const cells = encode(drawTeam(team.minis(teamShown)))
  if (cells === teamPainted) return
  teamPainted = cells
  void $.ui.blit({ requestId: site, key: 'equipo', cells, columns: teamShown * MINI_W }).catch(() => {})
}

function tick($: EngineInterface) {
  tickTeam($)
  frame += 1
  if (pending && frame >= HOLD_FRAMES) show($, pending)
  if (shown.state === 'done' && frame >= DONE_FRAMES) show($, rest())
  if (!isBusy && shown.state === 'agents' && team.working === 0) show($, REST)
  if (!isBusy && shown.state === 'idle' && team.working > 0) show($, rest())
  if (site === null) return
  const cells = encode(draw(shown.state, frame))
  if (cells === painted) return
  painted = cells
  void $.ui.blit({ requestId: site, key: 'mascota', cells }).catch(() => {})
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'mascota', description: 'Muestra u oculta la mascota de Claude' })
    const hidden = (await $.store.get('isHidden')) === true
    await update($, isHidden, () => hidden)
    show($, REST)
    // Tras recargar el mod, recupera a los que siguen trabajando.
    const live = await $.agent.list().catch(() => [])
    for (const a of live) if (a.status === 'running') team.add(a.id, a.description || a.type)
    publish($)
    timer?.cancel()
    timer = $.clock.every(FRAME_MS, () => tick($))
    return next(e)
  })

  on('command.run', { command: 'mascota' }, async $ => {
    const hidden = !(await read($, isHidden))
    await update($, isHidden, () => hidden)
    await $.store.set('isHidden', hidden)
    return { text: hidden ? 'Mascota oculta. Escribe /mascota para volver a verla.' : 'Mascota visible.' }
  })

  on('turn.start', ($, e, next) => {
    if (e.agentId) team.go(e.agentId, { state: 'thinking', detail: '' })
    else {
      isBusy = true
      go($, { state: 'thinking', detail: '' }, true)
    }
    return next(e)
  })

  // Solo observa: cada pieza de la respuesta pasa intacta. Lo de un subagente mueve a su ayudante.
  on('turn.step', async function* ($, e, next) {
    const stream = next(e)
    const id = e.agentId
    const start: Mood = { state: 'thinking', detail: '' }
    if (id) team.go(id, start)
    else go($, start)
    while (true) {
      const step = await stream.next()
      if (step.done) {
        const uses = step.value.toolUses
        const first = uses[0]
        if (first) {
          const m = classify(first.name, first.input)
          const more = uses.length > 1 ? ` (+${uses.length - 1})` : ''
          const mood: Mood = { ...m, detail: m.detail + more }
          if (id) team.go(id, mood)
          else go($, mood, m.state === 'waiting')
        }
        return step.value
      }
      const mood = moodOf(step.value)
      if (mood && id) team.go(id, mood)
      else if (mood) go($, mood)
      yield step.value
    }
  })

  // Un fallo aquí nunca debe frenar a un agente: el `catch` lo deja pasar tal cual.
  on('agent.spawn', async ($, e, next) => {
    const started = await next(e)
    if (started.agentId) team.add(started.agentId, e.description || e.subagentType)
    return started
  }).catch(($, e, next) => next(e))

  on('classic.PermissionRequest', ($, e, next) => {
    go($, { state: 'waiting', detail: 'Falta tu permiso' }, true)
    return next(e)
  })

  on('turn.complete', ($, e, next) => {
    if (e.agentId) team.go(e.agentId, { state: 'done', detail: '' }, true)
    else {
      isBusy = false
      go($, e.isAborted || team.working > 0 ? rest() : { state: 'done', detail: '' }, true)
    }
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const rows = H / 2
    const isHiddenNow = await read($, isHidden)
    const { state, detail } = await read($, mood)
    if (e.surface !== 'terminal' || isHiddenNow || e.props.hasSurvey || e.props.maxRows < rows || e.props.bodyColumns < W) {
      site = null
      return next(e)
    }
    site = e.requestId
    const { Box, Raster, Text } = $.ui.resolve(e)
    const { color } = LABELS[state]
    const list = await read($, mates)
    const working = list.filter(m => m.mood.state !== 'done').length
    const title = state === 'agents' && working > 0
      ? `Coordinando ${working} ${working === 1 ? 'agente' : 'agentes'}…`
      : LABELS[state].title
    const room = Math.floor((e.props.bodyColumns - W - 4 - TEXT_COLUMNS) / MINI_W)
    teamShown = Math.max(0, Math.min(MAX_MINIS, team.size, room))
    const width = e.props.bodyColumns - W - 2 - (teamShown > 0 ? teamShown * MINI_W + 2 : 0)
    const free = rows - 1 - (detail !== '' ? 1 : 0)
    const lines = list.length > free ? list.slice(0, free - 1) : list
    if (teamShown > 0) teamPainted = encode(drawTeam(team.minis(teamShown)))
    const cells = encode(draw(shown.state, frame))
    painted = cells
    return (
      <Box flexDirection="row" gap={2}>
        <Raster key="mascota" columns={W} rows={rows} cells={cells} />
        {teamShown > 0 && <Raster key="equipo" columns={teamShown * MINI_W} rows={rows} cells={teamPainted} />}
        {e.props.bodyColumns >= W + 26 && (
          <Box flexDirection="column" justifyContent="center" height={rows} width={width}>
            <Text bold color={color} wrap="truncate-end">{title}</Text>
            {detail !== '' && <Text dimColor wrap="truncate-end">{detail}</Text>}
            {lines.map(m => (
              <Text wrap="truncate-end">
                <Text color={`#${m.color.toString(16).padStart(6, '0')}`}>● {m.name}</Text>
                <Text dimColor> {LABELS[m.mood.state].title}{m.mood.detail && ` ${m.mood.detail}`}</Text>
              </Text>
            ))}
            {lines.length < list.length && <Text dimColor>y {list.length - lines.length} más</Text>}
          </Box>
        )}
      </Box>
    )
  })
}
