---
name: push-to-github
description: 'Commit and push pending changes in this repo to GitHub over SSH with a descriptive commit message. Use when the user says "push the changes", "push to github", "commit and push", "publish changes", or "push via SSH". Runs a preflight (secret scan, markdown fence check, portal rebuild, JS and JSON syntax checks), reads the diffs, writes a commit message from what changed, and pushes main to origin.'
argument-hint: 'Optional: what the change is about, or files to leave out'
---

# Push to GitHub

Commit everything pending on `main` and push it to `origin` over SSH (`git@github.com:amaltapalov/AI-product-development-framework.git`).

## Procedure

1. **Preflight.** From the repo root run [preflight.sh](./scripts/preflight.sh):
   ```sh
   sh .agents/skills/push-to-github/scripts/preflight.sh
   ```
   It prints the branch, status, diff stat and untracked files, scans for credentials, checks that code fences are balanced in changed markdown, rebuilds `portal/index.html` when `portal/` or `markdowns/` changed, and runs `node --check` and JSON parsing on changed files. It exits non-zero on any failure.
   - Stop if the branch is not `main`, or if the tree is clean: tell the user there is nothing to push.
   - Stop and report if the secret scan finds anything. Do not commit it.
   - Fix or report any build, fence or syntax failure before going on.

2. **Read the diffs.** Run `git --no-pager diff` on every changed file and read new untracked files. If the output is large, read it from the saved file. The message must describe only what the diffs show. Never guess.

3. **Check what will be pushed.** Run `git --no-pager log --oneline origin/main..HEAD`. If commits already sit there that were not made in this session, list them for the user before pushing.

4. **Stage.** `git add -A`, or the specific paths if the user asked to leave files out. `.DS_Store` and `.impeccable/` are ignored by git.

5. **Commit** with `git commit -q -F - <<'EOF' ... EOF`, following the message format below.

6. **Push.** `git push origin main`. Then run `git log --oneline -1` and `git status --short` to confirm the commit is on `origin/main` and the tree is clean.

7. **Report** in a few lines: the commit hash, what it covers, the checks that ran, and anything not verified (for example, the rendered page was not checked in a browser). Mention any unexpected commits that went up with it.

## Commit message format

- Subject: imperative, under 72 characters, says what changed and where. Example: `Add tabbed, annotated example answers to the v1.3 framework`.
- Blank line, then bullets grouped under short area headings that match the repo: `Framework v1.3`, `Portal`, `Docs`, `Skills`.
- One bullet per real change, naming the file when it helps (`app.js: ...`, `styles.css: ...`).
- When `portal/index.html` changed only because of the rebuild, end with `index.html regenerated for the new script and stylesheet hashes`.
- No claims the diff doesn't support, no emojis, no "various fixes".

## Rules

- Never force-push, amend pushed commits, or use `--no-verify`.
- Never delete branches or files as part of a push.
- If the push is rejected because the remote moved, run `git pull --rebase origin main`, re-run the preflight, then push. Ask first if the rebase has conflicts.
