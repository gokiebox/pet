import type { Mood } from '../types'

const text = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '')
const base = (v: unknown) => text(v).split('/').pop() ?? ''

function host(v: unknown): string {
  try {
    return new URL(text(v)).hostname
  } catch {
    return ''
  }
}

const NETWORK = /(^|[;&|(]\s*)(sudo\s+)?(ssh|scp|rsync|curl|wget|gh|ping|git\s+(\S+\s+)?(push|pull|fetch|clone))\b/
const WRITES = /(^|[^0-9&])>{1,2}\s*[^&\s]|\bsed\s+-i|\btee\b/
const LOOKS = /^\s*(cd|echo|ls|cat|head|tail|grep|rg|find|sed\s+-n|wc|tree|stat|file|git\s+(status|log|diff|show))\b/

/** Qué escena corresponde a una herramienta y a sus argumentos. */
export function classify(tool: string, raw: unknown): Mood {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const about = text(input.description)
  switch (tool) {
    case 'Write':
    case 'Edit':
    case 'NotebookEdit':
      return { state: 'coding', detail: base(input.file_path ?? input.notebook_path) }
    case 'Read':
      return { state: 'reading', detail: base(input.file_path) }
    case 'Grep':
    case 'Glob':
      return { state: 'reading', detail: text(input.pattern) }
    case 'WebFetch':
      return { state: 'connecting', detail: host(input.url) }
    case 'WebSearch':
      return { state: 'connecting', detail: text(input.query) }
    case 'Agent':
    case 'Task':
    case 'Workflow':
    case 'SendMessage':
      return { state: 'agents', detail: about }
    case 'AskUserQuestion':
    case 'ExitPlanMode':
      return { state: 'waiting', detail: '' }
    case 'Bash': {
      const command = typeof input.command === 'string' ? input.command : ''
      const detail = about || text(command)
      if (NETWORK.test(command)) return { state: 'connecting', detail }
      if (WRITES.test(command.replace(/\S*>\s*\/dev\/null/g, ''))) return { state: 'coding', detail }
      // Solo analiza si todos los comandos encadenados son de consulta.
      if (command.split(/&&|;|\n/).filter(part => part.trim()).every(part => LOOKS.test(part))) return { state: 'reading', detail }
      return { state: 'running', detail }
    }
  }
  if (tool.startsWith('mcp__')) return { state: 'connecting', detail: (tool.split('__')[1] ?? '').replace(/[-_]+/g, ' ') }
  return { state: 'running', detail: tool }
}
