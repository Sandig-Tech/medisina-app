# ADR-0008: Structured request logging controlled by `LOG_LEVEL`

- **Status:** Proposed — implemented in code; pending team review
- **Date:** 2026-12-21

## Context
Debugging the live backend meant guessing: a failed Supabase call, a missing `users` row, or a rejected token all looked the same from the browser.

## Decision
- A small dependency-free logger (`apps/api/src/lib/logger.ts`) with levels `error`, `warn`, `info` (default), `verbose`, `debug`, set by the `LOG_LEVEL` environment variable. What each level adds is documented in the header of `logger.ts` and in `apps/api/.env.example`.
- Every request gets an id (`x-request-id` header, reused if the caller sends one). `AsyncLocalStorage` puts it on every log line the request causes, including database calls.
- The Supabase client's `fetch` is wrapped so each database and auth call is logged: path, status, and duration at `verbose`; filters and request bodies at `debug`; failures at `warn` or `error` at any level.
- API request logs redact query values for `q`, `search`, `medicine`, and `path`. Search terms can reveal health interests.
- Credentials, tokens, passwords, API keys, and PINs are masked by key name; long strings are truncated.

## Why
Request ids tie a browser error to server lines. Wrapping `fetch` once covers every route without per-route logging.

## Consequences
- `debug` logs request and response bodies, which can contain personal data (names, chat messages, prescription details). It is for local use only, because of RA 10173. The API warns at startup if it is on.
- `verbose` logs user and record ids but not content.
- Output is plain text on stdout/stderr, which Vercel captures. There is no JSON mode.
- The web app has no equivalent logging.
