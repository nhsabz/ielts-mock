# Build guide: free, open-source IELTS practice app

From an empty PC to a launched app, step by step. Build with Claude Code, one prompt at a time.
After every prompt: test it in the browser, then commit.

---

## Phase 0 — Tools and accounts (1 day)

### Install on your PC
1. **Node.js LTS** — nodejs.org. Check: `node -v`
2. **pnpm** — `npm install -g pnpm`
3. **Git** — git-scm.com. Then set your name/email:
   `git config --global user.name "Your Name"` and `git config --global user.email "you@example.com"`
4. **VS Code** — to read the code Claude writes.
5. **Claude Code** — already installed. Run `claude` once and sign in.

### Create free accounts
| Service | Why | What to copy |
|---|---|---|
| GitHub | Code hosting, open source | — |
| Supabase | Login, database, file storage | Project URL, anon key, service-role key |
| Vercel | Hosting (sign in with GitHub) | — |
| Google AI Studio | Gemini API (writing + speaking grading) | API key |
| Z.ai | GLM-4.7-Flash (free fallback) | API key |
| OpenRouter | `:free` models (second fallback) | API key |

Keep all keys in a password manager. Never paste them into code or chat.

---

## Phase 1 — Repo setup (1 hour)

1. On GitHub: **New repository** → name it (e.g. `ielts-practice`) → Public → add README → create.
2. Connect your project folder to it (example: `D:\NH IT\IeltsMock`):
   ```
   cd "D:\NH IT\IeltsMock"
   git init -b main
   git remote add origin https://github.com/<your-username>/ielts-practice.git
   git pull origin main
   ```
3. Put these in the root folder:
   - `CLAUDE.md` (the rules file)
   - `SPEC.md` (copy the "Spec for your app" section from the feature-map doc)
   - `BUILD_GUIDE.md` (this file)
4. Create `content-private/` and add it to `.gitignore` — your full question bank goes here (see Phase 3).
5. Commit: `git add . && git commit -m "Add project docs" && git push`
6. Start Claude Code in the folder: `claude`

---

## Phase 2 — MVP build (2–4 weeks)

Paste each prompt into Claude Code. Wait until it finishes and tests pass. Try it with `pnpm dev` at http://localhost:3000. Commit. Then the next one.

### Prompt 1 — Setup, login, onboarding
```
Read CLAUDE.md and SPEC.md.

Set up the project: Next.js (App Router, TypeScript strict), Tailwind, shadcn/ui, Zod, Vitest, Playwright, pnpm.
Supabase auth with email magic link and Google sign-in. .env.example with every variable, README with setup steps, LICENSE (AGPL-3.0).

Build onboarding after first login: target band (5.0–9.0), exam date (optional), Academic or General Training, feedback language (English or Bangla). Save it in a `profiles` table via a migration with row-level security.

Build a simple dashboard: greeting, target band, exam-date countdown, and four skill cards (Reading, Listening, Writing, Speaking) linking to empty pages.

List the files you'll create first. Add unit tests for profile validation and a Playwright test for sign-in → onboarding → dashboard (mock auth).
```
**You do:** create `.env.local` from `.env.example` and paste your Supabase keys. In Supabase → Authentication → Providers, turn on Google.

### Prompt 2 — Content format and import
```
Read CLAUDE.md. Build the content system.

- Zod schemas for Reading tests (3 passages, question groups), Listening tests (4 parts, audio file per part, question groups), Writing tests (Task 1 prompt + image, Task 2 prompt), Speaking tests (Part 1 questions, Part 2 cue card, Part 3 questions). Every test has id, title, type (academic/general), difficulty, source.
- Question group types: TFNG, YNNG, matching headings, matching information, matching features, matching sentence endings, MCQ single, MCQ multiple, sentence/summary/note/table/form/flow-chart completion, diagram/plan/map labelling, short answer. Each group has instructions, word limit, and answers (with accepted alternatives).
- Database tables + migrations + RLS for tests, question groups and questions. Private storage bucket for audio and images.
- scripts/import-content.ts: reads JSON + media from content-private/, validates, uploads to Supabase. Re-running updates instead of duplicating.
- Add 2 small sample tests per skill in content/samples/ for demos and tests.
- Write a CONTENT_FORMAT.md explaining the JSON format with an example, so I can add tests.
```
**You do:** start converting tests into JSON in `content-private/` (Claude Code can help: give it a text file of a test and ask it to convert it to the format).

### Prompt 3 — Reading test engine
```
Read CLAUDE.md. Build Reading practice.

- /reading: test library with filters (Academic/General, difficulty, not started/completed).
- Instructions page, then mode choice: Practice (untimed or 60 min timer, click a word for its meaning, highlight text, notepad) or Exam (strict 60 min countdown, auto-submit, flag questions for review).
- Test screen: passage and questions side by side on desktop (resizable), tabs on mobile; part tabs with answered counts; numbered question navigator; widgets for every question type in the schema; autosave every 10 s.
- Submit confirmation. Score on the server (case-insensitive, accepted alternatives, word-limit check). Convert raw score to band with the standard Academic and General tables in lib/scoring/.
- Result page: band, score /40, accuracy, time; breakdown by passage and by question type; answer sheet (your answer vs correct); full question review.

Tests: every question type's scoring, band conversion tables, autosave, e2e for taking a sample test.
```

### Prompt 4 — Writing practice
```
Read CLAUDE.md. Build Writing practice (grading comes in the next prompt).

- /writing library like Reading.
- Instructions page; Timed (60 min, auto-submit) or Untimed (stopwatch).
- Test screen: Task 1 / Task 2 tabs, prompt (with chart image) + answer side by side on desktop, tabs on mobile, live word count with progress to 150/250, autosave.
- Submit confirmation showing time and words per task.
- Save in `writing_submissions` (migration + RLS) with status "pending".
- "Custom question" mode: user pastes any Task 1/Task 2 prompt (and uploads a chart image for Task 1) and writes an answer.

Tests: word counter, autosave, e2e write-and-submit.
```

### Prompt 5 — AI writing grading (free APIs)
```
Read CLAUDE.md "AI grading design". Build writing grading.

- lib/grading/providers.ts: one OpenAI-compatible client. lib/grading/config.ts: fallback chain Gemini → Z.ai glm-4.7-flash → OpenRouter :free, keys from env. Move to the next provider on 429, 5xx or timeout.
- lib/grading/schema.ts: Zod output schema from CLAUDE.md.
- Prompts for Task 1 (Academic chart: send the image to a vision-capable model — Gemini; General letter) and Task 2, built from the public IELTS band descriptors. Evidence before each band. JSON only. Bangla explanations when the user's language is Bangla.
- Queue: `grading_jobs` table; submit creates a job and, after the response is sent, starts the worker with Next.js after(). /api/cron/grade (protected by CRON_SECRET) sweeps stuck/failed jobs; schedule it with a Vercel daily cron and a GitHub Actions workflow every 10 minutes. Jobs run one at a time. Retry once on bad JSON; mark failed after all providers fail, and show a "Retry grading" button.
- Result page: overall band, 4 criteria bands, essay with inline error highlights (click → correction + reason), top 3 fixes, which provider graded it, "AI estimate, not official" note.
- Settings: optional own API key (Gemini or OpenRouter), stored encrypted, used first for that user.
- Per-user daily limit (default 10 essays/day, configurable) to protect the shared free quota.

Tests: schema parsing (valid/broken), fallback order with mocked 429s, band rounding, queue worker.
```
**You do:** add `GEMINI_API_KEY`, `ZAI_API_KEY`, `OPENROUTER_API_KEY`, `CRON_SECRET` to `.env.local`.

### Prompt 6 — Reports and dashboard
```
Read CLAUDE.md. Build progress tracking.

- /reports: all results (all skills), filters, best band, tests this week.
- Dashboard: current band per skill (latest), overall estimate, practice minutes last 7 days, last 5 results, weak question types (Reading/Listening, last 90 days) with a "practise this" link.
```

**MVP done.** Deploy it now (Phase 5) and share with 5–10 friends before building more.

---

## Phase 3 — Content

- Store your question bank as JSON in `content-private/` and import with `pnpm import-content`.
- Fill the `source` field for each test.
- Start with ~4 tests per skill; add more as users ask.
- Have 1–2 friends check answer keys — a wrong key frustrates users more than anything else.

---

## Phase 4 — Version 2 (4–6 weeks)

### Prompt 7 — Listening
```
Read CLAUDE.md. Build Listening practice using the content system.
Sound check before starting. Practice mode: audio player with ±10 s skip, speed 0.5×–2×, transcript after submit. Exam mode: each part plays once, volume only, 2-minute final review. Same scoring, band tables and result page pattern as Reading (spelling must be exact; accepted alternatives allowed).
```

### Prompt 8 — Speaking with AI grading
```
Read CLAUDE.md. Build Speaking practice.
Mic test page. Part 1 questions, Part 2 cue card (1 min prep timer, 2 min recording), Part 3 questions; record each answer in the browser (MediaRecorder), upload to private storage.
Grading job: send audio to Gemini (audio input) for transcript + scoring on Fluency & Coherence, Lexical Resource, Grammatical Range & Accuracy, Pronunciation, with evidence quotes from the transcript. Fallback: if Gemini fails, transcribe with any free speech-to-text provider in config, then grade the transcript with the text chain and mark pronunciation as "not assessed".
Result page: bands, transcript with highlighted errors, better phrasings, top 3 fixes (Bangla option), play back each answer.
Custom cue card mode.
```

### Prompt 9 — Diagnostic test and study plan
```
Read CLAUDE.md. Build a ~20-minute diagnostic: 10 grammar/vocab questions, 1 short reading passage, 1 short listening clip, a 10-minute Task 2, 1 cue card. Estimate a band range per skill. Then generate a study plan with the AI chain: weekly goals and daily tasks (linked to real tests in the app) based on weak areas, target band and exam date. Show "Today's tasks" on the dashboard.
```

### Prompt 10 — Vocabulary and streaks
```
Read CLAUDE.md. Build vocabulary flashcards by topic and level with spaced repetition (SM-2), "save word" from reading passages with English + Bangla meaning (AI-generated, cached). Add XP for completed activities, daily streak with a calendar, and editable daily goals. No leaderboards yet.
```

### Prompt 11 — AI tutor chat
```
Read CLAUDE.md. Build an IELTS tutor chat using the AI chain (streaming). It can see the user's profile, recent results and study plan. Modes: explain a concept, review a mistake (paste an answer), build a strategy. English or Bangla. Per-user daily message limit.
```

---

## Phase 4b — Check grading accuracy (do before telling people the scores are reliable)

### Prompt 12 — Evaluation script
```
Read CLAUDE.md. Build scripts/eval-grading.ts: reads essays with known examiner bands from eval/essays/*.json, grades each with every configured provider, and prints a table: provider, mean absolute error, % within ±0.5 band, % of invalid JSON, average time. Save results to eval/results/<date>.json.
```
**You do:** collect 30–50 essays with examiner band scores into `eval/essays/`. Run it. Tune prompts until error is ≤ 0.5 band. Put the final numbers in the README.

---

## Phase 5 — Deploy (half a day)

1. **Supabase:** create a second project for production (keep the first for development). Run migrations: `pnpm supabase db push`. Import content into production.
2. **Vercel:** Add New → Project → import your GitHub repo.
3. Add all environment variables from `.env.example` (production values).
4. Check `vercel.json` has the daily sweep cron (`/api/cron/grade`), the GitHub Actions workflow calls it every 10 minutes with `CRON_SECRET`, and add `CRON_SECRET` + your site URL as GitHub repo secrets.
5. **Supabase → Auth → URL configuration:** add your Vercel URL as Site URL and redirect URL. Update the Google OAuth redirect too.
6. Deploy. Test sign-up, a reading test, a writing test, grading, on your phone too.
7. Optional: a custom domain (Vercel → Domains).

---

## Phase 6 — Launch and grow

1. README: what it is, screenshots, how to run locally, how to add content, grading accuracy numbers, privacy note (essays and audio go to Google/Z.ai/OpenRouter for grading; free tiers may use data), "not affiliated with IELTS".
2. Add CONTRIBUTING.md, issue templates, and a few "good first issue" labels.
3. Share in Bangladeshi IELTS Facebook groups, r/IELTS, your university, and LinkedIn.
4. Watch usage against free API quotas. If you hit limits: lower per-user daily limits, add more fallback providers, ask for sponsors (GitHub Sponsors), or push the "use your own key" option.

---

## Things to know about using internet questions

- Many tests online are scans or copies of Cambridge IELTS books. Publishers send takedown requests (DMCA) to GitHub and hosts, and a takedown can remove your whole repo or site.
- That's why the setup keeps the question bank in Supabase and out of the public repo, and records a `source` for each test — so you can remove any test quickly if asked.
- If you want zero risk later, gradually replace imported tests with original ones (Claude can draft them; a friend checks them).
