# claude-mods

Three Claude Code mods:

- **master-prompt**: an "✨ Master prompt" button above the prompt box rewrites your draft into a more ambitious, detailed prompt (Undo puts your original back). `/master <prompt>` rewrites a prompt and sends it.
- **usage-monitor**: a row above the prompt with the 5-hour and weekly usage limits (percent used and time to reset) and the context window fill.
- **cache-timer**: shows whether the prompt cache is warm, a countdown to when it expires, and a reminder one minute before it goes cold.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install master-prompt --marketplace lshakir0001-cell/claude-mods
/plugin install usage-monitor --marketplace lshakir0001-cell/claude-mods
/plugin install cache-timer --marketplace lshakir0001-cell/claude-mods
```

Answer `y` to add the marketplace, then choose the user scope.

From a shell:

```
claude plugin install master-prompt --marketplace lshakir0001-cell/claude-mods
claude plugin install usage-monitor --marketplace lshakir0001-cell/claude-mods
claude plugin install cache-timer --marketplace lshakir0001-cell/claude-mods
```

In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with `lshakir0001-cell/claude-mods`, then Add plugin.

The usage limits show only on a Claude subscription, after the first reply of a session.

## License

MIT
