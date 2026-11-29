# CLAUDE.md

Instructions for Claude Code working in this repo. Read this and `SPEC.md` before every task.

## What this project is

A free, open-source IELTS practice web app for students in Bangladesh and everywhere else.
Students practise all four skills, get AI band scores and feedback, and see what to fix next.
Explanations are available in English and Bangla.

- Free for everyone. Never add paywalls, ads or tracking.
- Code license: AGPL-3.0 (change to MIT if preferred).

## Stack

- Next.js (App Router) + TypeScript (strict mode), deployed on Vercel
- Tailwind CSS for styling; shadcn/ui for components
- Supabase: auth (email + Google), Postgres, storage (chart images, audio)
- Zod for validating all external data (API input, AI output, content files)
- Vitest for unit tests, Playwright for end-to-end tests
- pnpm as package manager

Don't add a new dependency without saying why in the commit message. Prefer the standard library and what's already installed.

## Folder layout

```
app/                Next.js routes (pages, API routes)
components/         UI components
lib/
  grading/          AI grading: providers, prompts, schemas, queue
  scoring/          raw score -> band conversion (Reading/Listening)
  db/               Supabase client and queries
content/samples/    2 small sample tests per skill (committed, used in tests and demos)
content-private/    your full question bank (git-ignored, imported into Supabase)
scripts/            import-content.ts, eval-grading.ts
supabase/migrations SQL migrations (never edit the DB by hand)
tests/              Vitest + Playwright tests
```

## Hard rules

1. **Test content stays out of the public repo.** Questions, passages, audio and images are imported into Supabase (database + private storage) with `scripts/import-content.ts` from the git-ignored `content-private/` folder. Only the 2 sample tests in `content/samples/` are committed. Every test record has a `source` field (where it came from).
2. **No secrets in code.** API keys live in `.env.local` (git-ignored). Keep `.env.example` updated with every variable name and a comment.
3. **Validate AI output.** Every AI response is parsed with a Zod schema. On invalid JSON, retry once, then fail gracefully with a clear message to the user.
4. **Never trust the client for scores.** Reading/Listening answers are checked and scored on the server.
5. **Every feature ships with tests.** At least unit tests for logic; an e2e test for each main user flow.
6. **Accessibility.** Keyboard navigation, labels on every input, colour contrast AA.
7. **Mobile first.** Every page must work on a 360px-wide phone screen.

## AI grading design

- All providers go through one interface in `lib/grading/providers.ts` using the OpenAI-compatible chat API (base URL + model + key from config).
- Provider order and models are configured in `lib/grading/config.ts`, not hard-coded elsewhere. Default fallback chain: Gemini -> Z.ai GLM-4.7-Flash -> OpenRouter `:free`.
- On HTTP 429, 5xx or timeout, move to the next provider. Log which provider graded each essay.
- Users may add their own API key in settings; it overrides the default chain for them. Store it encrypted, never log it.
- Grading runs through a queue (`grading_jobs` table + worker), never inside the submit request. After the submit response is sent, kick off the worker with Next.js `after()`; a scheduled sweep (Vercel daily cron + GitHub Actions every 10 min) retries stuck or failed jobs.
- Prompts are built from the public IELTS band descriptors and live in `lib/grading/prompts/`. The model must quote evidence from the essay before giving each criterion band.
- Output schema (Zod, in `lib/grading/schema.ts`): overall band, band per criterion (Task Response/Achievement, Coherence & Cohesion, Lexical Resource, Grammatical Range & Accuracy), error list (quote, correction, reason, criterion), top 3 fixes, Bangla explanation for each fix.
- Bands are 0-9 in steps of 0.5. Round the overall band the official way.

## Code style

- Small, focused files. Server components by default; client components only when needed.
- Name things plainly: `submitEssay`, `gradeWritingJob`, not `handleStuff`.
- No `any`. No commented-out code. Comments explain *why*, not *what*.
- UI text in English with a Bangla translation in `lib/i18n/`. When writing Bangla, use Bangla script and keep English technical words in English.

## Workflow

- Work on one feature at a time, as asked. Don't build features that weren't requested.
- Before coding, list the files you'll create or change and wait for "go" if the change touches the database schema.
- After coding: run `pnpm lint`, `pnpm typecheck`, `pnpm test`. Fix failures before saying you're done.
- Write commit messages in the imperative: "Add Task 2 word counter".
- Update `README.md` and `.env.example` when setup steps change.
