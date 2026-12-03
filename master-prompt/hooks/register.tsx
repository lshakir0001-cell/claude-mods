import { atom, read, update } from 'claude-code'
import type { EngineInterface as Engine, Register } from 'claude-code'

const isBusy = atom({ plugin: 'master-prompt', key: 'isBusy' } as const, false)
const previous = atom({ plugin: 'master-prompt', key: 'previous' } as const, null)

const SYSTEM = `You are a prompt engineer. Rewrite the user's draft prompt for an AI coding and research agent so it is more ambitious, specific and complete.

Rules:
- Keep the user's intent, language (reply in the same language the draft is written in) and every concrete detail they gave.
- State the goal, the context, the constraints, and what "done" looks like.
- Ask for a thorough, high-quality result: consider edge cases, verify the work, explain the key decisions.
- Break bigger work into clear steps when that helps.
- Do not invent facts, file names or requirements the draft does not imply.
- Output ONLY the rewritten prompt, with no preamble, quotes or commentary.`

type Rewrite = { text: string } | { error: string }

async function rewrite($: Engine, draft: string): Promise<Rewrite> {
  const r = await $.model.complete({
    model: 'sonnet',
    system: SYSTEM,
    prompt: `Draft prompt:\n<<<\n${draft}\n>>>`,
    maxTokens: 2048,
  })
  if (!r.isAnswered) {
    return { error: r.reason }
  }
  const text = r.text.trim()

  return text ? { text } : { error: 'empty-reply' }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'master',
      description: 'Rewrite a prompt to be more ambitious, then send it (/master <prompt>)',
    })

    return next(e)
  })

  // /master <prompt>: rewrite it and send the rewritten prompt.
  on('command.run', { command: 'master' }, async ($, e) => {
    const draft = e.args.trim()
    if (!draft) {
      return { text: 'Usage: /master <your prompt>. Or type a draft and press "Master prompt" above the box.' }
    }
    const out = await rewrite($, draft)
    if ('error' in out) {
      return { text: `Master prompt failed (${out.error}).` }
    }
    void $.prompt.submit({ text: out.text })

    return { text: 'Master prompt sent.' }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) {
      return next(e)
    }
    const { Box, Button, Text } = $.ui.resolve(e)
    const busy = await read($, isBusy)
    const undo = await read($, previous)

    const improve = async () => {
      if (await read($, isBusy)) return
      const { text } = await $.prompt.read()
      const draft = text.trim()
      if (!draft) {
        $.ui.toast('Type a prompt first, then press Master prompt.')
        return
      }
      await update($, isBusy, () => true)
      try {
        const out = await rewrite($, draft)
        if ('error' in out) {
          $.ui.toast(`Master prompt failed (${out.error}).`)
          return
        }
        await update($, previous, () => text)
        await $.prompt.fill({ text: out.text, mode: 'replace' })
      } finally {
        await update($, isBusy, () => false)
      }
    }

    const revert = async () => {
      const old = await read($, previous)
      if (old === null) return
      await $.prompt.fill({ text: old, mode: 'replace' })
      await update($, previous, () => null)
    }

    return (
      <Box>
        {busy ? (
          <Text dimColor>✨ Rewriting your prompt…</Text>
        ) : (
          <Button key="master" label="✨ Master prompt" onPress={improve} />
        )}
        {!busy && undo !== null && <Button key="undo" label="Undo" onPress={revert} />}
      </Box>
    )
  })

  // Clear the undo once a prompt is sent.
  on('prompt.submit', ($, e, next) => {
    void update($, previous, () => null).catch(() => undefined)

    return next(e)
  })
}
