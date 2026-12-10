# EverFerry: keep your Mac awake for long agent runs

Long tasks get cut off when the Mac goes to sleep, the screensaver starts or the screen locks: an overnight Claude run, a computer-use agent clicking through apps, a big build or test suite.

This plugin adds one skill. Tell Claude "keep my Mac awake until 8am" or "keep it awake while you run this", and it keeps the Mac and its screen awake for that long: no idle sleep, no screensaver, no lock screen. Say "let the Mac sleep" to stop early.

It uses macOS's built-in `caffeinate`. No dependencies, no binaries, nothing sent anywhere. macOS only.

## Want it automatic?

The full version in the same repository keeps the Mac awake on its own while Claude Code works on a turn and lets go when it finishes. Install it from GitHub:

```
/plugin marketplace add softinfer/everferry
/plugin install everferry@softinfer
```

See https://github.com/softinfer/everferry.

## Screens on all night?

[EverFerry](https://softinfer.com/everferry/) is a space screensaver for the Mac: idle screens turn into a slow night sky, each display on its own, while your Mac keeps working.

MIT License. Made by Softinfer, support@softinfer.com.
