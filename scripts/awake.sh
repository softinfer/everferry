#!/bin/bash
# Keeps the Mac (and, by default, its screen) awake from the moment you send Claude a
# prompt until it finishes the turn. Uses macOS's built-in caffeinate.
#
#   awake.sh start [agent]   when the agent starts working
#        Claude Code: UserPromptSubmit   Antigravity: PreInvocation
#   awake.sh stop  [agent]   when it is done
#        Claude Code: Stop, SessionEnd   Antigravity: Stop
# agent is the name of the agent's process: claude (default) or agy.
# Starting again while already held does nothing, so a start before every model call is fine.
#
# The assertion is tied to the agent's process with `caffeinate -w`, so it also ends
# if the agent quits or crashes, and it never outlives EVERFERRY_AWAKE_MAX_HOURS.
# Settings (environment variables):
#   EVERFERRY_AWAKE_DISPLAY=0      keep only the Mac awake; let the screen sleep
#   EVERFERRY_AWAKE_MAX_HOURS=12   upper limit for one turn
#   EVERFERRY_AWAKE_LOG=/path      append what happens to this file
set -u
[ "$(uname)" = Darwin ] || exit 0
[ -x /usr/bin/caffeinate ] || exit 0

action=${1:-start}
agent=${2:-claude}
# Antigravity reads stdout as JSON, and its Stop needs a decision.
case "$agent/$action" in
    agy/stop) echo '{"decision":"allow"}' ;;
    agy/*)    echo '{}' ;;
esac
input=$(cat)
session=$(printf '%s' "$input" | sed -En 's/.*"(session_id|conversationId)"[[:space:]]*:[[:space:]]*"([^"]*)".*/\2/p' | head -1)
session=${session//[^A-Za-z0-9_-]/}
dir="${TMPDIR:-/tmp}/everferry-awake"
mkdir -p "$dir"
pidfile="$dir/${session:-default}.pid"

log() { [ -n "${EVERFERRY_AWAKE_LOG:-}" ] && echo "$(date +%T) $*" >> "$EVERFERRY_AWAKE_LOG"; return 0; }
running() { [ -f "$pidfile" ] && kill -0 "$(cat "$pidfile")" 2>/dev/null; }

if [ "$action" = stop ]; then
    running && kill "$(cat "$pidfile")" 2>/dev/null && log "released ($session)"
    rm -f "$pidfile"
    exit 0
fi

running && exit 0

# The nearest ancestor that is the agent (its program, or a node script, named $agent)
# is the process that ran this hook.
owner=""
pid=$PPID
while [ -n "$pid" ] && [ "$pid" -gt 1 ]; do
    if [ "$(basename "$(ps -o comm= -p "$pid")")" = "$agent" ] ||
       ps -o command= -p "$pid" | grep -Eq "^[^ ]*node [^ ]*/$agent( |$)"; then owner=$pid; break; fi
    pid=$(ps -o ppid= -p "$pid" | tr -d ' ')
done

flags=(-i -u)                                     # no idle sleep; count as user activity (no screensaver)
[ "${EVERFERRY_AWAKE_DISPLAY:-1}" = 0 ] || flags+=(-d)
hours=${EVERFERRY_AWAKE_MAX_HOURS:-12}
flags+=(-t $(( ${hours%%.*} * 3600 )))
[ -n "$owner" ] && flags+=(-w "$owner")

nohup /usr/bin/caffeinate "${flags[@]}" </dev/null >/dev/null 2>&1 &
echo $! > "$pidfile"
log "kept awake ($session) caffeinate ${flags[*]}"
exit 0
