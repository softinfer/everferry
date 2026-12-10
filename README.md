# EverFerry: keep your Mac awake while your AI agent works

Long tasks get cut off when the Mac goes to sleep, the screensaver starts or the screen locks: a Claude Code or Antigravity run overnight, a computer-use agent clicking through apps, a big build or test suite. EverFerry keeps the Mac and its screen awake **only while the agent is working**, and lets it sleep again the moment the work is done. No app to keep open and nothing to remember to switch off.

It uses macOS's built-in `caffeinate`. No dependencies, no binaries, nothing sent anywhere.

## Claude Code plugin

```
/plugin marketplace add softinfer/everferry-awake
/plugin install everferry@softinfer
```

- When you send a prompt, the Mac and its screen stay awake: no idle sleep, no screensaver, no lock screen.
- When Claude finishes the turn, it lets go. If Claude Code quits or crashes, it lets go too.
- "Keep my Mac awake until 8am" works as well, also after Claude is done.

Settings, as environment variables:

| Variable | Default | |
|---|---|---|
| `EVERFERRY_AWAKE_DISPLAY` | `1` | `0` keeps the Mac awake but lets the screen turn off |
| `EVERFERRY_AWAKE_MAX_HOURS` | `12` | upper limit for one turn |
| `EVERFERRY_AWAKE_LOG` | | a file to log each start and release to |

## Antigravity plugin

```
agy plugin install https://github.com/softinfer/everferry-awake
```

Same behaviour: awake while the agent works, released when it stops.

## MCP server: Codex, Cursor, Claude Desktop and others

Tools: `keep_awake` (hours, screen on or off), `allow_sleep`, `awake_status`. When the client quits, the Mac may sleep again.

```json
{
  "mcpServers": {
    "everferry": { "command": "npx", "args": ["-y", "everferry-awake"] }
  }
}
```

Codex (`~/.codex/config.toml`):

```toml
[mcp_servers.everferry]
command = "npx"
args = ["-y", "everferry-awake"]
```

Needs Node 18 or later.

## The screen all night

Keeping the screen on means it shows the same picture for hours. The [EverFerry app](https://softinfer.com/everferry/) turns any screen you're not using into a slow night sky with an old ferry drifting by, while your agent's screenshots and clicks still see the real desktop. More: [softinfer.com/everferry/keep-mac-awake](https://softinfer.com/everferry/keep-mac-awake/).

## Check it yourself

```bash
pmset -g assertions | grep caffeinate   # while the agent works: held; afterwards: nothing
test/run.sh                             # the automated checks (macOS)
```

## License

MIT. Made by [Softinfer](https://softinfer.com).
