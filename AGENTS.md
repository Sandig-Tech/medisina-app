# Medisina — Agent Entry

Read [`CONTEXT.md`](./CONTEXT.md) for the canonical project map and task routing. Do not copy its source facts into provider-specific files.

For the actual code paths and change impact, start at [`docs/system-map/AGENTS.md`](./docs/system-map/AGENTS.md). Source code is authoritative for implemented behavior; architecture and product documents describe constraints or intended design where stated.

For substantial code work, use `pstack:poteto-mode` when the host supports Agent Skills. Otherwise read `.agents/skills/pstack/upstream/skills/poteto-mode/SKILL.md` and the relevant linked playbook.

## Git workflow and delivery

These rules take precedence over the Git steps in Agent Skills, including the pstack playbooks (rebasing, amending, worktrees, pushing, and merging). [ADR-0018](./docs/adr/0018-agent-git-workflow-and-delivery.md) records why.

### Choose a delivery method

- **Direct access to the user's repository (CLI or IDE):** edit the working tree and commit on a feature branch. Do not deliver patch files.
- **Cloud agent with its own checkout:** commit on a feature branch. You may push that branch when the task or platform needs it to deliver the work. Never push to `main`.
- **Chat-only session:** deliver patches, even if you can clone the repository into a sandbox. Do not claim to have changed or committed to the user's repository.

If access is limited, say so and ask for the files or context you need. Do not silently switch methods.

### Before editing

1. Fetch the latest remote references (`git fetch`). A chat-only session clones or fetches if it can, and states the base commit.
2. Read these instructions and any other applicable contributor or agent instructions.
3. Check the branch and working tree (`git status --short --branch`).
4. Preserve existing user changes. Never overwrite, discard, or stage unrelated work.
5. On `main`, create a task branch from the latest `origin/main`, such as `feat/live-chat`, `fix/auth-validation`, or `docs/setup-guide`.
6. On a feature branch, stay on it unless asked otherwise.

If switching branches could disturb uncommitted changes, or local `main` has unpushed commits the task depends on, stop and ask.

### Branch and history safety

- Never commit feature work directly to `main`.
- Do not rebase a feature branch onto `main`, or merge `main` into it, unless asked. If being behind affects the task, report it.
- Do not amend, rebase, reset, force-push, or otherwise rewrite history without explicit authorization.
- Do not merge into `main` unless asked.
- Do not push unless asked, except as allowed for cloud agents above.
- Stop and ask before any operation that may be destructive.

### Commit conventions

Make one logical change per commit. Each commit should type-check and build on its own.

Subject format: `[type/scope]: short imperative summary`, or `[type]: summary` when no scope fits.

- `[feat/web]: receive chat messages live`
- `[fix/api]: reject expired tokens`
- `[docs]: update setup guide`

Types: `feat` (new functionality), `fix` (bug fix), `docs`, `refactor` (no behavior change), `test`, and `chore` (maintenance).

Add a body only when the reason or a required step is not obvious. End each message with `Co-authored-by: <agent name> <agent email>`, using the agent's real identity. Never invent a name or address; if none is known, leave the trailer out and say so.

### Validation

Run the checks that apply to the change:

- `npm run lint`
- `npm run build`
- `npm run test:api`
- `npm test --workspace=@medisina/web`

Fix failures your change causes. Do not make unrelated changes to satisfy checks that already fail. Report each check as passed, failed, or not run, and never claim one you did not run.

### Chat-only patches

- Use `git format-patch -k` when you have real commits. Otherwise provide unified diffs and call them that.
- Number patches `0001`, `0002`, and so on in application order, one logical change each.
- State the base commit and check that the patches apply to it. If you cannot, say so.
- Keep earlier patches available until the user confirms they applied them, when file storage allows.

Give exact commands. For `git format-patch` files, create the branch first (skip this if already on the target feature branch), then apply every patch in order:

```bash
git fetch origin
git switch -c <branch> origin/main
git am -k 0*.patch
```

Generate the files with `git format-patch -k` and apply them with `git am -k`, or the `[type/scope]:` prefix is lost. Keep only the current set of patches where that pattern matches, or list the filenames instead. For plain diffs, use `git apply` and commit locally.

#### Author attribution reminder

Always include this reminder when delivering patches.

`git am` keeps the patch author and records the user as committer. To make the user the author too, configure their identity if needed:

```bash
git config user.name "Your Name"
git config user.email "your@email.com"
```

Then, **only if the last `N` commits are exactly the newly applied patches**:

```bash
git rebase HEAD~N --exec "git commit --amend --no-edit --reset-author"
```

This rewrites those commits and resets their author and author date. Do not run it if the range includes other commits, or if the commits were already pushed or shared without coordinating with collaborators.

Plain diffs committed by the user already carry their identity, so no rewrite is needed; say so.

### Completion report

- **All sessions:** summary of changes, check results, and required manual steps such as migrations or environment variables.
- **Direct and cloud:** branch, commit hashes and subjects, and whether anything was pushed.
- **Chat-only:** base commit, patch filenames in order, application commands, and the attribution reminder.
