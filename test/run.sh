#!/bin/bash
# All checks. macOS only.  Usage: test/run.sh
cd "$(dirname "$0")/.."
f=0
echo "== hooks";      test/hooks.sh 2>/dev/null | grep -E "^(PASS|FAIL)" ; [ ${PIPESTATUS[0]} = 0 ] || f=1
echo "== mcp server"; node test/mcp.mjs || f=1
[ $f = 0 ] && echo "ALL PASSED" || echo "SOME FAILED"; exit $f
