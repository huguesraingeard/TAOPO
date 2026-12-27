#!/usr/bin/env bash
# Runs the Tao Po browser tests against a mock Firebase. Usage: bash tests/e2e/run_all.sh
# Needs: python3, playwright (pip install playwright), Google Chrome at $CHROME or /usr/bin/google-chrome.
cd "$(dirname "$0")"; ROOT="$(cd ../.. && pwd)"; export TAOPO_ROOT="$ROOT"
(cd "$ROOT" && python3 -m http.server 8766 >/dev/null 2>&1) & SRV=$!
sleep 1; pass=0; fail=0; failed=""
for t in ci cf2 am ka lk cl fb cp ch ho kp wk pe inv rc; do
  out=$(timeout 300 python3 "$t.py" 2>&1)
  if echo "$out" | grep -q "^ERRS: \[\]" && ! echo "$out" | grep -q "Traceback"; then pass=$((pass+1)); echo "PASS $t"
  else fail=$((fail+1)); failed="$failed $t"; echo "FAIL $t"; echo "$out" | grep -v "agent-proxy\|accounts.google\|Allowed\|allowed\|README\|If a host" | grep -A3 "Traceback\|ERRS\|Error\|Call log" | head -12 | sed 's/^/    /'; fi
done
kill $SRV 2>/dev/null; echo "SUMMARY pass=$pass fail=$fail${failed:+ failed:$failed}"
