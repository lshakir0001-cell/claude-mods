import { atom, read, update } from 'claude-code'
import type { EngineInterface as Engine, Register, SessionPromptCache, Timer } from 'claude-code'

import type { Cache } from '../types'

const cacheAtom = atom({ plugin: 'cache-timer', key: 'cache' } as const, null, { shape: 'cache-1' })
const nowAtom = atom({ plugin: 'cache-timer', key: 'now' } as const, 0)

let warning: Timer | undefined

function take(p: SessionPromptCache): Cache {
  return { expiresAt: p.expiresAt, ttl: p.ttl, isWarm: p.isWarm, lastMiss: p.lastMissCauses }
}

function mmss(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, '0')}`
}

async function tick($: Engine) {
  const t = await $.clock.now()
  await update($, nowAtom, () => t)
}

// Toast one minute before the cache goes cold.
async function arm($: Engine, c: Cache) {
  warning?.cancel()
  warning = undefined
  if (c.expiresAt === undefined) return
  const left = c.expiresAt - (await $.clock.now())
  if (left > 60_000) {
    warning = $.clock.after(left - 60_000, () => {
      $.ui.toast('Prompt cache expires in 1 minute: send a message now to keep it warm')
    })
  }
}

async function store($: Engine, p: SessionPromptCache | undefined) {
  if (!p) return
  const c = take(p)
  await update($, cacheAtom, () => c)
  await tick($)
  await arm($, c)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const ran = await next(e)
    await store($, (await $.session.usage()).promptCache)
    $.clock.every(15_000, () => void tick($))

    return ran
  })

  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('promptCache')) {
      await store($, e.promptCache)
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const c = await read($, cacheAtom)
    if (e.props.hasSurvey || c === null) {
      return next(e)
    }
    const now = await read($, nowAtom)
    const { Text } = $.ui.resolve(e)
    const left = c.expiresAt === undefined ? 0 : c.expiresAt - now
    const warm = left > 0

    if (!warm) {
      return (
        <Text>
          <Text color="blue">❄ Cache cold</Text>
          <Text dimColor> (TTL {c.ttl}) · next message re-reads the whole context</Text>
        </Text>
      )
    }

    return (
      <Text>
        <Text color={left < 60_000 ? 'yellow' : 'green'}>🔥 Cache warm {mmss(left)}</Text>
        <Text dimColor> left (TTL {c.ttl})</Text>
      </Text>
    )
  })
}
