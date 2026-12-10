#!/bin/bash
# Checks the hook script against the real power assertions (pmset), with a stand-in
# "claude" process. macOS only. Usage: test/hooks.sh
set -u
cd "$(dirname "$0")/.."
work=$(mktemp -d); trap 'pkill -f "$work/" 2>/dev/null; rm -rf "$work"' EXIT
ln -s /bin/bash "$work/claude"                       # a process whose name is "claude"
fail=0
count() { pmset -g assertions | grep -c '(caffeinate)'; }
base=$(count)                                       # other caffeinate runs on this Mac are left alone
check() { # check <label> <expected number of new caffeinate assertions>
    sleep 1
    n=$(( $(count) - base ))
    if [ "$n" -eq "$2" ]; then echo "PASS $1 ($n)"; else echo "FAIL $1: $n new assertions, expected $2"; fail=1; fi
}

# A turn: start, then stop.
"$work/claude" -c "echo '{\"session_id\":\"t1\"}' | scripts/awake.sh start; sleep 30" &
claude_pid=$!
check "turn started: Mac and screen kept awake" 3
pmset -g assertions | grep '(caffeinate)' | grep -q PreventUserIdleDisplaySleep && echo "PASS screen kept on" || { echo "FAIL screen not kept on"; fail=1; }
echo '{"session_id":"t1"}' | scripts/awake.sh start; check "second start doesn't add more" 3
echo '{"session_id":"t1"}' | scripts/awake.sh stop; check "turn finished: released" 0

# Claude Code crashes mid-turn: the assertion goes with it.
"$work/claude" -c "echo '{\"session_id\":\"t2\"}' | scripts/awake.sh start; sleep 30" &
claude_pid=$!
check "second turn started" 3
kill $claude_pid; wait $claude_pid 2>/dev/null
check "Claude Code gone: released" 0

# Screen allowed to sleep.
"$work/claude" -c "echo '{\"session_id\":\"t3\"}' | EVERFERRY_AWAKE_DISPLAY=0 scripts/awake.sh start; sleep 30" &
sleep 1
pmset -g assertions | grep '(caffeinate)' | grep -q PreventUserIdleDisplaySleep && { echo "FAIL screen kept on with DISPLAY=0"; fail=1; } || echo "PASS DISPLAY=0 lets the screen sleep"
echo '{"session_id":"t3"}' | scripts/awake.sh stop; check "released again" 0

# Antigravity: same, with their own process names, ids and JSON replies.
for agent in agy; do
    ln -s /bin/bash "$work/$agent"
    key=session_id; [ $agent = agy ] && key=conversationId
    "$work/$agent" -c "echo '{\"$key\":\"$agent-1\"}' | scripts/awake.sh start $agent > $work/$agent.out; sleep 30" &
    agent_pid=$!
    check "$agent: kept awake" 3
    grep -q "^{" "$work/$agent.out" && echo "PASS $agent: replies JSON" || { echo "FAIL $agent: no JSON reply"; fail=1; }
    kill $agent_pid; wait $agent_pid 2>/dev/null
    check "$agent gone: released" 0
    echo "{\"$key\":\"$agent-1\"}" | scripts/awake.sh stop $agent > /dev/null
done
[ "$(echo '{"conversationId":"z"}' | scripts/awake.sh stop agy)" = '{"decision":"allow"}' ] && echo "PASS agy Stop lets the agent stop" || { echo "FAIL agy Stop reply"; fail=1; }

[ $fail = 0 ] && echo "all passed" || echo "SOME FAILED"; exit $fail
