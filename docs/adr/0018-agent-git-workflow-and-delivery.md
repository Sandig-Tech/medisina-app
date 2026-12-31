# ADR-0018: Environment-aware agent Git workflow and delivery

- **Status:** Accepted
- **Date:** 2026-12-31

## Context

Agents work on this repository from CLI and IDE tools, cloud checkouts, and chat-only sessions. They differ in what they can change, so one delivery instruction does not fit them all. Agents also need shared branch and commit conventions that protect user work and history.

## Decision

The root [`AGENTS.md`](../../AGENTS.md) is the canonical source for the agent Git workflow:

- Agents with the user's repository commit locally on a feature branch.
- Cloud agents may push their own feature branch when delivery needs it.
- Chat-only sessions deliver patches.
- No agent commits feature work to `main` or rewrites history without authorization.
- These rules override the Git steps in Agent Skills, including pstack playbooks.

## Why

Direct commits avoid needless patch handoffs, while patches keep chat-only work honest about what it changed. Pstack playbooks allow rebasing, amending, and force-pushing, so precedence has to be explicit.

## Consequences

- Provider-specific instruction files point to `AGENTS.md` instead of copying it.
- Re-authoring applied patches with `--reset-author` rewrites history, so users must check the commit range first.
- This changes contributor workflow only, not application behavior or architecture.
