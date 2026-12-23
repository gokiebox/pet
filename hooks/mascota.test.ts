import { expect, mock, test } from 'claude-code/testing'

import { classify } from './classify'

const BAND = {
  plugin: 'mascota-viva', component: 'AbovePrompt', requestId: 'band', surface: 'terminal',
  props: {
    hasSurvey: false, isCollapsed: false, isWorking: true, maxRows: 20, bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 20 }, view: {},
  },
} as const

test('cada herramienta tiene su escena', () => {
  const s = (tool: string, input: unknown = {}) => classify(tool, input).state
  expect(s('Edit', { file_path: '/a/b.ts' })).toBe('coding')
  expect(s('Read')).toBe('reading')
  expect(s('mcp__blender__look')).toBe('connecting')
  expect(s('Bash', { command: 'ssh atom uptime' })).toBe('connecting')
  expect(s('Bash', { command: 'grep -n x y 2>/dev/null' })).toBe('reading')
  expect(s('Bash', { command: 'ls x 2>&1' })).toBe('reading')
  expect(s('Bash', { command: 'cat > a.py <<E' })).toBe('coding')
  expect(s('Bash', { command: 'npm test' })).toBe('running')
  expect(s('Bash', { command: 'wc -l a.py && python3 a.py' })).toBe('running')
  expect(s('Bash', { command: 'cd /x && ls; cat y' })).toBe('reading')
  expect(s('AskUserQuestion')).toBe('waiting')
})

test('cada subagente tiene su ayudante', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  on('ui.blit', () => ({ value: {} }))
  on('command.register', () => ({ value: { command: 'mascota' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('agent.list', () => ({ value: [] }))
  on('turn.complete', () => ({ text: '' }) as never)
  let n = 0
  on('agent.spawn', () => ({ model: 'haiku', agentId: `a${++n}` }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount(BAND)
  const has = async (re: RegExp) => (await ui.find({ type: 'Text', text: re })) !== undefined
  for (const description of ['Revisar web', 'Buscar precios']) {
    await $.agent.spawn({ prompt: 'x', description, subagentType: 'Explore' } as never)
  }
  await clock.advance(400)
  expect(await has(/Revisar web/)).toBe(true)
  expect(await has(/Buscar precios/)).toBe(true)
  expect(await has(/Coordinando 2 agentes/)).toBe(true)
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 'x', agentId: 'a1', reason: 'completed' } as never)
  await clock.advance(400)
  expect(await has(/Coordinando 1 agente…/)).toBe(true)
  await clock.advance(6000)
  expect(await has(/Revisar web/)).toBe(false)
  expect(await has(/Buscar precios/)).toBe(true)
  await ui.unmount()
})

test('sigue el turno, se anima y se oculta', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  let blits = 0
  on('agent.list', () => ({ value: [] }))
  on('ui.blit', () => { blits += 1; return { value: {} } })
  on('command.register', () => ({ value: { command: 'mascota' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }) as never)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount(BAND)
  const title = async (re: RegExp) => (await ui.find({ type: 'Text', text: re })) !== undefined
  expect(await title(/Listo/)).toBe(true)
  await $.turn.start({ text: 'hola', turnId: 't' })
  expect(await title(/Pensando/)).toBe(true)
  await clock.advance(1200)
  expect(blits > 3).toBe(true)
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't', reason: 'completed' } as never)
  expect(await title(/Terminé/)).toBe(true)
  await clock.advance(6000)
  expect(await title(/Listo/)).toBe(true)
  await $.command.run({ command: 'mascota', args: '' } as never)
  expect(await title(/Listo/)).toBe(false)
  await ui.unmount()
})
