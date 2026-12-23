import type { MascotaState } from '../types'

/** Lienzo en píxeles; cada celda de la terminal muestra dos píxeles, uno sobre otro. */
export const W = 38
export const H = 14

/** Color 0xRRGGBB, o -1 para transparente. */
export type Pixels = Int32Array

const BODY = 0xd97757
const SHADE = 0xb85c3e
const DARK = 0x1f1a17
const WHITE = 0xf4efe6
const GREY = 0x9a9a9a
const STEEL = 0xc4c8cc
const STEEL_DARK = 0x7f868c
const SCREEN = 0x16202b
const GREEN = 0x4ecb71
const YELLOW = 0xf5c542
const BLUE = 0x3f8fe0
const CYAN = 0x5fd7e8
const PINK = 0xe86fa0
const PURPLE = 0xb48ef0

type Eyes = 'open' | 'blink' | 'up' | 'right' | 'happy'
type Pose = { x?: number; y?: number; eyes?: Eyes; left?: number; right?: number; reach?: number; step?: boolean }

function rect(p: Pixels, x: number, y: number, w: number, h: number, c: number) {
  const width = p.length / H
  for (let j = y; j < y + h; j++) {
    for (let i = x; i < x + w; i++) {
      if (i >= 0 && i < width && j >= 0 && j < H) p[j * width + i] = c
    }
  }
}

/** Dibuja un mapa de letras: cada letra es un color de `key`; el punto es transparente. */
function map(p: Pixels, x: number, y: number, rows: string[], key: Record<string, number>) {
  rows.forEach((row, j) => {
    ;[...row].forEach((ch, i) => {
      const c = key[ch]
      if (c !== undefined) rect(p, x + i, y + j, 1, 1, c)
    })
  })
}

/** El personaje: 16 de ancho con los brazos y 9 de alto; `y` es la parte alta del cuerpo. */
function claude(p: Pixels, pose: Pose = {}) {
  const { x = 0, y = 5, eyes = 'open', left = 0, right = 0, reach = 0, step = false } = pose
  rect(p, x + 2, y, 12, 7, BODY)
  rect(p, x, y + 3 + left, 2, 2, BODY)
  rect(p, x + 14, y + 3 + right, 2 + reach, 2, BODY)
  const legs = [3, 5, 10, 12]
  legs.forEach((lx, i) => rect(p, x + lx, y + 7, 1, step && i % 2 === 0 ? 1 : 2, SHADE))
  for (const ex of [5, 10]) {
    if (eyes === 'open') rect(p, x + ex, y + 2, 1, 2, DARK)
    if (eyes === 'up') rect(p, x + ex + 1, y + 1, 1, 2, DARK)
    if (eyes === 'right') rect(p, x + ex + 1, y + 2, 1, 2, DARK)
    if (eyes === 'blink') rect(p, x + ex, y + 3, 1, 1, DARK)
    if (eyes === 'happy') {
      rect(p, x + ex, y + 2, 1, 1, DARK)
      rect(p, x + ex - 1, y + 3, 1, 1, DARK)
      rect(p, x + ex + 1, y + 3, 1, 1, DARK)
    }
  }
}

const blinks = (f: number) => f % 34 > 31

/** Líneas de código: tramos [sangría, largo, color...]. */
const CODE: [number, ...[number, number][]][] = [
  [0, [3, PURPLE], [5, CYAN]],
  [1, [4, YELLOW], [5, WHITE]],
  [2, [3, PINK], [6, GREEN]],
  [2, [6, CYAN], [2, WHITE]],
  [1, [2, PINK], [4, YELLOW]],
  [0, [4, PURPLE]],
  [1, [7, GREEN], [2, WHITE]],
  [0, [2, PURPLE], [6, YELLOW]],
]

function codeLine(p: Pixels, x: number, y: number, n: number, chars: number) {
  const [indent, ...parts] = CODE[n % CODE.length]!
  let at = indent
  let left = chars
  for (const [len, color] of parts) {
    const shown = Math.min(len, left)
    if (shown > 0) rect(p, x + at, y, shown, 1, color)
    at += len + 1
    left -= len
  }
}

function coding(p: Pixels, f: number) {
  // Primero saca la laptop cerrada, después levanta la tapa y recién ahí teclea.
  const slide = Math.max(0, 6 - f * 2)
  const lid = Math.max(0, Math.min(10, (f - 3) * 2))
  const typing = f > 9
  claude(p, { eyes: blinks(f) ? 'blink' : 'right', right: typing ? (f % 2 ? 2 : 3) : 2, reach: 2, left: typing && f % 4 < 2 ? 1 : 0 })
  const x = 19 + slide
  rect(p, x - 1, 12, 19, 1, STEEL)
  rect(p, x - 1, 13, 19, 1, STEEL_DARK)
  if (lid > 0) rect(p, x + 1, 12 - lid, 16, lid, STEEL)
  if (lid > 2) rect(p, x + 2, 13 - lid, 14, lid - 2, SCREEN)
  if (!typing) return
  const t = f - 10
  const per = 9
  const line = Math.floor(t / per)
  const first = Math.max(0, line - 3)
  for (let i = first; i <= line; i++) {
    codeLine(p, x + 3, 4 + (i - first) * 2, i, i === line ? (t % per) + 1 : 99)
  }
}

function thinking(p: Pixels, f: number) {
  const t = f % 40
  claude(p, { eyes: blinks(f) ? 'blink' : 'up', right: f % 16 < 8 ? -1 : 0 })
  if (f > 2) rect(p, 17, 5, 1, 1, WHITE)
  if (f > 4) rect(p, 19, 3, 2, 2, WHITE)
  if (f <= 6) return
  const bob = t < 20 ? 0 : 1
  rect(p, 24, bob, 11, 8, WHITE)
  rect(p, 22, 2 + bob, 15, 4, WHITE)
  for (let i = 0; i < 3; i++) {
    const on = Math.floor(f / 4) % 4 > i
    rect(p, 25 + i * 4, 3 + bob, 2, 2, on ? BODY : 0xd8d0c4)
  }
}

function reading(p: Pixels, f: number) {
  claude(p, { eyes: blinks(f) ? 'blink' : 'right', right: 0, reach: 1 })
  rect(p, 20, 0, 14, 14, WHITE)
  const lens = [10, 8, 10, 6, 9, 7]
  const row = Math.floor(f / 12) % 6
  lens.forEach((n, i) => rect(p, 22, 1 + i * 2 + 1, n, 1, i === row ? YELLOW : 0xb9b2a6))
  // La lupa recorre la línea resaltada.
  const mx = 20 + (f % 12)
  const my = row * 2
  map(p, mx, my, ['.kkk.', 'kbbbk', 'kbwbk', 'kbbbk', '.kkkk', '....kk'], { k: 0x5a4632, b: 0xa9dcf0, w: 0xffffff })
}

function connecting(p: Pixels, f: number) {
  const up = f % 6 < 3
  claude(p, { eyes: blinks(f) ? 'blink' : 'right', right: up ? -1 : 0 })
  // Antena con luz.
  rect(p, 7, 3, 1, 2, GREY)
  rect(p, 7, 2, 1, 1, up ? YELLOW : 0xa03030)
  // Datos que van y vienen.
  for (let i = 0; i < 2; i++) {
    rect(p, 17 + ((f + i * 4) % 8), 5, 1, 1, CYAN)
    rect(p, 24 - ((f + i * 4) % 8), 9, 1, 1, YELLOW)
  }
  // El planeta gira: los continentes se desplazan por dentro del círculo.
  const land = ['..##......##....', '.####....####...', '.#####..#####...', '..###....####.#.', '...##.....##....', '...###....#.....', '....##...##.....', '....#....###....', '.........##.....', '................', '...##.....###...', '..####...#####..']
  const half = [2, 4, 5, 5, 6, 6, 6, 6, 5, 5, 4, 2]
  half.forEach((h, j) => {
    for (let i = -h; i < h; i++) {
      const isLand = land[j]![(i + 8 + Math.floor(f / 2)) % 16] === '#'
      rect(p, 32 + i, 1 + j, 1, 1, isLand ? GREEN : BLUE)
    }
  })
}

function running(p: Pixels, f: number) {
  claude(p, { eyes: blinks(f) ? 'blink' : 'right', right: f % 8 < 4 ? 0 : 1, reach: 1 })
  rect(p, 19, 0, 19, 14, SCREEN)
  rect(p, 19, 0, 19, 2, 0x4a5560)
  rect(p, 20, 0, 1, 1, 0xff5f56)
  rect(p, 22, 0, 1, 1, YELLOW)
  rect(p, 24, 0, 1, 1, GREEN)
  rect(p, 21, 3, 1, 1, GREEN)
  rect(p, 22, 4, 1, 1, GREEN)
  rect(p, 21, 5, 1, 1, GREEN)
  const typed = Math.min(9, f)
  rect(p, 24, 4, typed, 1, WHITE)
  if (f % 6 < 3) rect(p, 25 + typed, 3, 1, 3, WHITE)
  if (f < 10) return
  const lens = [11, 7, 13, 9, 5, 12]
  const at = Math.floor((f - 10) / 5)
  for (let i = 0; i < Math.min(2, at + 1); i++) rect(p, 21, 7 + i * 2, lens[(at + i) % 6]!, 1, 0x6f8a78)
  rect(p, 21, 11, 15, 2, 0x33404d)
  rect(p, 21, 11, ((f - 10) % 30) / 2 + 1, 2, GREEN)
}

function writing(p: Pixels, f: number) {
  claude(p, { eyes: blinks(f) ? 'blink' : 'open', right: f % 6 < 3 ? -1 : 0, left: f % 6 < 3 ? 0 : -1 })
  rect(p, 20, 0, 17, 10, WHITE)
  rect(p, 19, 1, 19, 8, WHITE)
  rect(p, 19, 9, 2, 2, WHITE)
  rect(p, 18, 10, 1, 1, WHITE)
  const lens = [13, 10, 14]
  let left = f % 46
  lens.forEach((n, i) => {
    const shown = Math.max(0, Math.min(n, left))
    if (shown > 0) rect(p, 21, 2 + i * 2, shown, 1, 0x6b625a)
    left -= n
  })
}

/** Dirige al equipo con un megáfono; los ayudantes reales se dibujan aparte. */
function agents(p: Pixels, f: number) {
  claude(p, { eyes: blinks(f) ? 'blink' : 'right', right: f % 8 < 4 ? -2 : -1 })
  const y = f % 8 < 4 ? 1 : 2
  map(p, 16, y, ['.......ww', '.....wwrr', 'kkwwwwrrr', 'kkwwwwrrr', 'kkwwwwrrr', '.k...wwrr', '.k.....ww'], { w: WHITE, r: 0xe5484d, k: STEEL_DARK })
  const n = Math.floor(f / 3) % 4
  if (n > 0) rect(p, 27, y + 2, 1, 3, YELLOW)
  if (n > 1) rect(p, 30, y + 1, 1, 5, YELLOW)
  if (n > 2) rect(p, 33, y, 1, 7, YELLOW)
}

function waiting(p: Pixels, f: number) {
  claude(p, { eyes: blinks(f) ? 'blink' : 'open', right: f % 6 < 3 ? -4 : -3 })
  const c = f % 12 < 8 ? YELLOW : 0xffe9a8
  rect(p, 21, 0, 11, 11, c)
  rect(p, 20, 1, 13, 9, c)
  rect(p, 20, 10, 2, 2, c)
  map(p, 24, 1, ['.kkk.', 'k...k', '....k', '...k.', '..k..', '..k..', '.....', '..k..'], { k: DARK })
}

function done(p: Pixels, f: number) {
  const jump = [0, 1, 3, 4, 3, 1][f % 6]!
  const isUp = f < 24
  claude(p, { y: 5 - (isUp ? jump : 0), eyes: 'happy', left: isUp ? -3 : 0, right: isUp ? -3 : 0 })
  rect(p, 23, 2, 9, 9, GREEN)
  rect(p, 22, 3, 11, 7, GREEN)
  rect(p, 24, 1, 7, 11, GREEN)
  map(p, 24, 3, ['......w', '.....ww', 'w...ww.', 'ww.ww..', '.www...', '..w....'], { w: 0xffffff })
  const colors = [YELLOW, PINK, CYAN, PURPLE, BODY]
  for (let i = 0; i < 9; i++) {
    const cx = [17, 19, 34, 36, 21, 35, 18, 33, 37][i]!
    rect(p, cx, (f + i * 5) % 14, 1, 1, colors[i % 5]!)
  }
}

function idle(p: Pixels, f: number) {
  const asleep = f > 260
  if (!asleep) {
    claude(p, { eyes: blinks(f) ? 'blink' : f % 120 > 90 ? 'right' : 'open' })
    return
  }
  claude(p, { y: 5, eyes: 'blink', left: f % 20 < 10 ? 0 : 1, right: f % 20 < 10 ? 0 : 1 })
  const z = ['www', '.w.', 'www']
  const n = Math.floor(f / 8) % 4
  if (n > 0) map(p, 17, 6, z, { w: GREY })
  if (n > 1) map(p, 21, 3, z, { w: STEEL })
  if (n > 2) map(p, 25, 0, z, { w: WHITE })
}

const SCENES: Record<MascotaState, (p: Pixels, f: number) => void> = {
  idle, thinking, coding, reading, connecting, running, writing, agents, waiting, done,
}

export function draw(state: MascotaState, frame: number): Pixels {
  const p = new Int32Array(W * H).fill(-1)
  SCENES[state](p, frame)
  return p
}

/** Ancho en píxeles de cada ayudante. */
export const MINI_W = 9
export const TEAM_COLORS = [BLUE, GREEN, PURPLE, PINK, YELLOW]

export type Mini = { color: number; state: MascotaState; frame: number; age: number }

const ICON_KEY = { w: WHITE, k: DARK, s: STEEL, d: SCREEN, g: GREEN, y: YELLOW, b: BLUE, c: CYAN, p: PURPLE, o: BODY, t: 0xb9b2a6 }

/** Lo que hace un ayudante, en 7 por 6 píxeles; cada escena alterna sus cuadros. */
const ICONS: Record<MascotaState, string[][]> = {
  idle: [['.......', '.......', '.......', '.......', '.......', '.......']],
  thinking: [
    ['.wwwww.', 'wwwwwww', 'wowtwtw', 'wwwwwww', '.wwwww.', '..w....'],
    ['.wwwww.', 'wwwwwww', 'wowowtw', 'wwwwwww', '.wwwww.', '..w....'],
    ['.wwwww.', 'wwwwwww', 'wowowow', 'wwwwwww', '.wwwww.', '..w....'],
  ],
  coding: [
    ['sssssss', 'sppddds', 'sddddds', 'sddddds', 'sssssss', '.......'],
    ['sssssss', 'sppccds', 'sdyydds', 'sddddds', 'sssssss', '.......'],
    ['sssssss', 'sppccds', 'sdyyyds', 'sdggdds', 'sssssss', '.......'],
  ],
  reading: [
    ['.wwwww.', '.yyytw.', '.wwwww.', '.tttww.', '.wwwww.', '.......'],
    ['.wwwww.', '.tttww.', '.wwwww.', '.yyyyw.', '.wwwww.', '.......'],
  ],
  connecting: [
    ['..bbb..', '.bggbb.', '.bggbb.', '.bbbgb.', '..bbb..', '.......'],
    ['..bbb..', '.bbggb.', '.bbggb.', '.gbbbb.', '..bbb..', '...c...'],
    ['..bgb..', '.bbbgb.', '.gbbgb.', '.gbbbb.', '..bbb..', '.......'],
  ],
  running: [
    ['sssssss', 'dgddddd', 'ddgwwdd', 'dgddddd', 'ddddddd', '.......'],
    ['sssssss', 'dgddddd', 'ddgwwwd', 'dgddddd', 'dggggdd', '.......'],
  ],
  writing: [
    ['wwwwwww', 'wttwwww', 'wwwwwww', 'wwwwwww', '.w.....', '.......'],
    ['wwwwwww', 'wtttttw', 'wwwwwww', 'wttwwww', '.w.....', '.......'],
  ],
  agents: [
    ['.......', 'b..g..p', '.......', '.......', '.......', '.......'],
    ['b.....p', '...g...', '.......', '.......', '.......', '.......'],
  ],
  waiting: [
    ['.yyyyy.', '.yykyy.', '.yykyy.', '.yyyyy.', '.yykyy.', '.......'],
  ],
  done: [
    ['.......', '......g', '.....gg', 'g...gg.', 'gg.gg..', '.ggg...'],
    ['......g', '.....gg', 'g...gg.', 'gg.gg..', '.ggg...', '..g....'],
  ],
}

function mini(p: Pixels, x: number, m: Mini) {
  // Entra saltando desde abajo; al terminar, festeja.
  const rise = Math.max(0, 7 - m.age * 2)
  const isBusy = m.state === 'coding' || m.state === 'running'
  const hop = m.state === 'done' && m.frame % 6 < 3 ? 1 : 0
  const y = 7 + rise - hop
  const arm = isBusy && m.frame % 4 < 2 ? 1 : 0
  rect(p, x + 1, y, 6, 5, m.color)
  rect(p, x, y + 2 - hop - arm, 1, 1, m.color)
  rect(p, x + 7, y + 1 - hop + arm, 1, 1, m.color)
  rect(p, x + 2, y + 5, 1, 2, m.color)
  rect(p, x + 5, y + 5, 1, 2, m.color)
  const isBlink = blinks(m.frame + x * 3)
  rect(p, x + 2, y + (isBlink ? 2 : 1), 1, isBlink ? 1 : 2, DARK)
  rect(p, x + 5, y + (isBlink ? 2 : 1), 1, isBlink ? 1 : 2, DARK)
  if (rise > 0) return
  const icons = ICONS[m.state]
  map(p, x, 0, icons[Math.floor(m.frame / 4) % icons.length]!, ICON_KEY)
}

/** El equipo: un ayudante por subagente, uno al lado del otro. */
export function drawTeam(team: Mini[]): Pixels {
  const p = new Int32Array(team.length * MINI_W * H).fill(-1)
  team.forEach((m, i) => mini(p, i * MINI_W, m))
  return p
}

const DEFAULT = 0x01000000

/** Empaqueta los píxeles como celdas de `Raster`, con medios bloques. */
export function encode(p: Pixels): string {
  const width = p.length / H
  const words = new Uint32Array(width * (H / 2) * 3)
  let at = 0
  for (let y = 0; y < H; y += 2) {
    for (let x = 0; x < width; x++) {
      const top = p[y * width + x]!
      const low = p[(y + 1) * width + x]!
      const cell =
        top < 0 && low < 0 ? [0x20, DEFAULT, DEFAULT]
        : top < 0 ? [0x2584, low, DEFAULT]
        : low < 0 ? [0x2580, top, DEFAULT]
        : [0x2580, top, low]
      words.set(cell, at)
      at += 3
    }
  }
  const bytes = new Uint8Array(words.buffer) as Uint8Array & { toBase64(): string }
  return bytes.toBase64()
}
