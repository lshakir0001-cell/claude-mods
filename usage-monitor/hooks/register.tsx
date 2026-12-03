import { atom, read, update } from 'claude-code'
import type { EngineInterface as Engine, Register, SessionContextUsage, SessionRateLimit } from 'claude-code'

import type { Snapshot } from '../types'

const snapshot = atom({ plugin: 'usage-monitor', key: 'snapshot' } as const, null, { shape: 'snap-1' })
const nowAtom = atom({ plugin: 'usage-monitor', key: 'now' } as const, 0)

const LABEL: Record<string, string> = { five_hour: '5h', seven_day: 'Week', spend_limit: 'Spend' }

function take(context: SessionContextUsage, limits: SessionRateLimit[]): Snapshot {
  return {
    limits: limits.map(l => ({ kind: l.kind, percentUsed: l.percentUsed, resetsAt: l.resetsAt })),
    contextPercent: context.percent,
    contextTokens: context.tokens,
    contextWindow: context.window,
  }
}

function bar(pct: number, width = 10): string {
  const full = Math.max(0, Math.min(width, Math.round((pct / 100) * width)))
  return '█'.repeat(full) + '░'.repeat(width - full)
}

function color(pct: number): string {
  return pct >= 90 ? 'red' : pct >= 70 ? 'yellow' : 'green'
}

function untilReset(iso: string | undefined, now: number): string {
  if (!iso || !now) return ''
  const ms = Date.parse(iso) - now
  if (!(ms > 0)) return ''
  const mins = Math.round(ms / 60000)
  const d = Math.floor(mins / 1440)
  const h = Math.floor((mins % 1440) / 60)
  const m = mins % 60
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`
}

function kTokens(n?: number): string {
  if (n === undefined) return '?'
  return n >= 1000 ? `${Math.round(n / 1000)}k` : String(n)
}

async function refresh($: Engine) {
  const u = await $.session.usage()
  await update($, snapshot, () => take(u.context, u.rateLimits))
  const t = await $.clock.now()
  await update($, nowAtom, () => t)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const ran = await next(e)
    await refresh($)
    // Keep the "resets in" times current.
    $.clock.every(60_000, () => {
      void $.clock.now().then(t => update($, nowAtom, () => t))
    })

    return ran
  })

  on('session.measure', async ($, e, next) => {
    await update($, snapshot, () => take(e.context, e.rateLimits))
    const t = await $.clock.now()
    await update($, nowAtom, () => t)

    const five = e.rateLimits.find(l => l.kind === 'five_hour')
    if (five && e.changed.includes('rateLimits') && five.percentUsed >= 90) {
      $.ui.toast(`5-hour limit at ${five.percentUsed}%`)
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const snap = await read($, snapshot)
    if (e.props.hasSurvey || snap === null) {
      return next(e)
    }
    const now = await read($, nowAtom)
    const { Box, Text } = $.ui.resolve(e)
    const ctx = snap.contextPercent

    return (
      <Box flexDirection="row" gap={2}>
        {snap.limits.length === 0 && <Text dimColor>Usage limits: no reading yet</Text>}
        {snap.limits.map(l => {
          const reset = untilReset(l.resetsAt, now)
          return (
            <Text key={l.kind}>
              <Text dimColor>{LABEL[l.kind] ?? l.kind} </Text>
              <Text color={color(l.percentUsed)}>{bar(l.percentUsed)} {l.percentUsed}%</Text>
              {reset !== '' && <Text dimColor> ↻{reset}</Text>}
            </Text>
          )
        })}
        <Text key="ctx">
          <Text dimColor>Context </Text>
          {ctx === undefined ? (
            <Text dimColor>—</Text>
          ) : (
            <Text color={color(ctx)}>
              {bar(ctx)} {ctx}% ({kTokens(snap.contextTokens)}/{kTokens(snap.contextWindow)})
            </Text>
          )}
        </Text>
      </Box>
    )
  })
}
