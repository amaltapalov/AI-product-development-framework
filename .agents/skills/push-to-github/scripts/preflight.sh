#!/bin/sh
# Pre-commit checks for push-to-github. Exits non-zero if any check fails.
cd "$(git rev-parse --show-toplevel)" || exit 1
fail=0

echo "branch: $(git branch --show-current)"
echo "--- status ---"; git status --short
echo "--- diff stat ---"; git --no-pager diff --stat
echo "--- untracked ---"; git ls-files --others --exclude-standard

changed=$( (git diff --name-only; git diff --cached --name-only; git ls-files --others --exclude-standard) | sort -u)
[ -z "$changed" ] && { echo "nothing to commit"; exit 0; }

echo "--- secret scan ---"
if printf '%s\n' "$changed" | while IFS= read -r f; do [ -f "$f" ] && printf '%s\0' "$f"; done \
  | xargs -0 grep -nIE -- '(BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-|sk-[A-Za-z0-9]{20,}|api[_-]?key *[:=] *["'\''][^"'\'']{12,}|password *[:=] *["'\''][^"'\'']{6,})'; then
  echo "FAIL: possible credentials above"; fail=1
else echo "clean"; fi

echo "--- markdown fences ---"
printf '%s\n' "$changed" | grep -E '\.md$' | while IFS= read -r f; do
  [ -f "$f" ] || continue
  n=$(grep -c '^```' "$f")
  if [ $((n % 2)) -ne 0 ]; then echo "FAIL: $f has $n fence lines (odd)"; echo x >> /tmp/push-preflight.$$; else echo "ok: $f ($n)"; fi
done
[ -f /tmp/push-preflight.$$ ] && { fail=1; rm -f /tmp/push-preflight.$$; }

if printf '%s\n' "$changed" | grep -qE '^(portal|markdowns)/'; then
  echo "--- build ---"
  python3 portal/build.py | tail -1 || { echo "FAIL: build"; fail=1; }
fi

echo "--- js syntax ---"
for f in $(printf '%s\n' "$changed" | grep -E '\.(m?js)$' | grep -v '\.min\.js$'); do
  [ -f "$f" ] || continue
  node --check "$f" && echo "ok: $f" || { echo "FAIL: $f"; fail=1; }
done

echo "--- json ---"
for f in $(printf '%s\n' "$changed" | grep -E '\.json$'); do
  [ -f "$f" ] || continue
  python3 -c "import json,sys; json.load(open(sys.argv[1]))" "$f" && echo "ok: $f" || { echo "FAIL: $f"; fail=1; }
done

echo "--- after rebuild ---"; git status --short
[ $fail -eq 0 ] && echo "PREFLIGHT OK" || echo "PREFLIGHT FAILED"
exit $fail
