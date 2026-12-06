# OpenMock

A free, open-source IELTS practice web app for students in Bangladesh and everywhere else. Practise all four skills, get AI band estimates and feedback in English or Bangla, and see what to fix next.

- Free for everyone: no paid plans, no ads, no tracking.
- Band scores are AI estimates, not official IELTS results. Not affiliated with IELTS, the British Council, IDP or Cambridge.
- License: [AGPL-3.0](LICENSE).

See [SPEC.md](SPEC.md) for the full feature plan and [BUILD_GUIDE.md](BUILD_GUIDE.md) for the build order.

## Status

Working now: sign in (email magic link, Google), onboarding (target band, exam date, test type, feedback language), a dashboard, the content system (test format, database tables, import script and 2 original sample tests per skill), and Reading practice: a test library with filters, Practice and Exam modes, a computer-style test screen (timer, autosave, highlighting, notes, word meanings, question navigator) and a result page with a band estimate, breakdown and answer review. Scores are worked out on the server. Writing practice: a test library, Timed (60 minutes, auto-submit) or Untimed, a test screen with the prompt and chart beside the answer, a live word count, autosave, and a "custom question" mode where you paste your own Task 1 or Task 2 question (and upload a chart). AI grading of Writing: essays go into a queue and are graded in the background by free AI models (Gemini, then Z.ai GLM-4.7-Flash, then an OpenRouter free model if one is busy). The result shows the Writing band, a band per criterion with quotes from the essay as evidence, the essay with clickable corrections, and the top 3 fixes in English and Bangla. Students can add their own free API key in Settings. Study: 27 short lessons covering every question type (tips, step-by-step methods, examples, useful phrases and common mistakes) in English and Bangla, open to everyone at `/study`, linked from weak question types on Reading results. Progress: the dashboard shows your latest band per skill, an overall estimate against your target, practice minutes for the last 7 days, your last 5 results and your weak Reading/Listening question types (last 90 days) with links to practise and to the matching lesson. `/reports` lists every finished test with skill and date filters, your best band and tests this week (weeks start on Monday, Bangladesh time). Listening practice: a test library, a sound check before each test, Practice mode (play/pause, skip ±10 seconds, speed 0.5×–2×, volume) and Exam mode (each part plays once with volume control only, the questions follow the recording, a reload carries on where the audio was, and a 2-minute final review ends with an automatic submit). Listening is marked on the server with exact spelling and the listed alternatives; the result page adds a transcript tab with each part's recording to replay. The content validator also rejects an accepted answer that is longer than its word limit. Speaking practice: a microphone check, Part 1 questions, a Part 2 cue card (1 minute to prepare with a notes box, then up to 2 minutes of recording) and Part 3 discussion, with questions shown and read aloud; each answer is recorded in the browser, converted to 16 kHz WAV and saved to private storage, and can be played back and recorded again. A custom cue card mode lets you type your own Part 2 topic. AI grading of Speaking runs in the same queue: Gemini listens to the audio (and judges pronunciation); if it is busy, the answers are transcribed by speech-to-text (Groq Whisper by default) and graded as text, with pronunciation marked "not assessed". The result shows the Speaking band, a band per criterion with evidence, your transcripts with corrections, better ways to say things, the top 3 fixes in English and Bangla, and playback of every answer. Diagnostic and study plan: a 20-minute diagnostic (10 grammar and vocabulary questions, a short Reading passage, a short Listening clip, a 10-minute Task 2 and a cue card) gives a band range per skill and a list of weak areas. From it, the AI writes a study plan with weekly goals and 14 days of daily tasks that link to real tests and lessons in the app, based on your weak areas, target band and exam date. The dashboard shows "Today's tasks", which you can tick off; a task linked to a test is also done when you finish that test. Vocabulary: topic decks by level studied as flashcards (Again / Hard / Good / Easy) with SM-2 spaced repetition and a "due today" count; "Save word" in Reading passages (Practice mode) and Listening transcripts adds the word to My words with an English and Bangla meaning written once by AI and cached. Motivation: XP for finished tests, the diagnostic, study tasks and flashcards (worked out from what you did, not stored as a counter), a daily streak with a month calendar at `/streak`, and daily goals (minutes, questions, tasks) you can edit in Settings. Each result page shows the XP it earned. AI tutor: a chat at `/tutor` that streams its answers and knows your target band, exam date, recent results, weak question types and study plan. Pick a mode (explain a concept, review a mistake by pasting an answer, or build a strategy) and English or Bangla replies; chats are saved so you can come back to them, and can be deleted.

## Tech stack

Next.js 16 (App Router, Cache Components) · TypeScript (strict) · Tailwind CSS 4 + shadcn/ui · Supabase (Auth, Postgres, Storage) · Zod · Vitest + Playwright · pnpm.

## Run it locally

You need Node.js 22.18 or newer (the import script uses Node's built-in TypeScript support), pnpm and a free [Supabase](https://supabase.com) project.

1. Install dependencies:
   ```
   pnpm install
   ```
2. Copy the env file and fill in your Supabase URL and publishable key:
   ```
   cp .env.example .env.local
   ```
3. Create the database tables in your Supabase project:
   ```
   pnpm supabase login
   pnpm supabase link --project-ref <your-project-ref>
   pnpm supabase db push --remote
   ```
   `--remote` is needed: without it, the Supabase CLI (v3) targets a local Docker database.
4. In the Supabase dashboard:
   - **Authentication → URL Configuration:** set Site URL to `http://localhost:3000` and add `http://localhost:3000/auth/callback` to Redirect URLs.
   - **Authentication → Providers → Google:** turn it on and paste your Google OAuth client ID and secret. In Google Cloud, the authorised redirect URI is `https://<your-project-ref>.supabase.co/auth/v1/callback`.
5. Add test content (format: [CONTENT_FORMAT.md](CONTENT_FORMAT.md)). Put `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` (the app also needs it at runtime: answer keys are only readable with it, so Reading tests are marked on the server), then import the samples and your own tests from `content-private/`:
   ```
   pnpm import-content --dir content/samples
   pnpm import-content
   ```
   A vocabulary deck is a JSON file with `"kind": "vocabulary"` in a `vocabulary/` folder: a topic, a level (B1, B2 or C1) and 5–80 words, each with an English meaning, a Bangla meaning and an optional example (see `content/samples/vocabulary/`). Re-importing a deck keeps students' progress on words that are still in it.

   A diagnostic set is a JSON file with `"kind": "diagnostic"` in a `diagnostic/` folder; it names one short Reading test and one short Listening test that must be in the same import (see `content/samples/diagnostic/`). The importer loads diagnostic sets after the tests.

   Optional: if you have the original study handouts (PDFs named as in `lib/study/lessons/`), put them in `content-private/study/` and upload them to the private `study` bucket. Signed-in students then see a link to them on each lesson:
   ```
   pnpm import-study
   ```
6. Set up AI grading (Writing). In `.env.local`, add at least one free key: `GEMINI_API_KEY` ([Google AI Studio](https://aistudio.google.com/apikey)), `ZAI_API_KEY` ([Z.ai](https://z.ai/manage-apikey/apikey-list)) or `OPENROUTER_API_KEY` ([OpenRouter](https://openrouter.ai/keys)). Gemini is the only one that can read Task 1 chart images. Also set `CRON_SECRET` and `API_KEY_ENCRYPTION_SECRET` to two different long random strings:
   ```
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   Provider order and models live in `lib/grading/config.ts`. Each user can have `GRADING_DAILY_LIMIT` essays graded per day (default 10), make `STUDY_PLAN_DAILY_LIMIT` study plans per day (default 3) save `WORD_MEANING_DAILY_LIMIT` new words per day (default 40) and send `TUTOR_DAILY_LIMIT` tutor messages per day (default 50; students with their own API key are not limited).
7. Start the app:
   ```
   pnpm dev
   ```
   Open http://localhost:3000.

### Grading in production

Essays are graded right after submitting (Next.js `after()`), one at a time. A sweep at `/api/cron/grade` retries failed or stuck jobs, queues essays and Speaking tests held back by the daily limit, and writes study plans that are still waiting. It runs once a day on Vercel Cron (`vercel.json`) and every 10 minutes from GitHub Actions (`.github/workflows/grade-sweep.yml`). For the GitHub one, add two repository secrets: `SITE_URL` (your Vercel URL) and `CRON_SECRET` (the same value as on Vercel). Set every variable from `.env.example` on Vercel too.

### Grading accuracy

`pnpm eval-grading` checks how close the AI Writing bands are to real examiner bands. It grades every essay in `eval/essays/` with every provider that has a key in `.env.local`, using the app's own prompt, Zod schema and band rounding, and prints one row per provider: mean absolute error (MAE), % of essays within ±0.5 band of the examiner, % of replies that were invalid JSON, and average time per essay. The full results (ids, bands and timings, no essay text) are saved to `eval/results/<date>.json`.

Put essays with known examiner bands in `eval/essays/` (git-ignored, because examiner-marked essays are usually third-party content), one JSON file each:

```json
{
  "id": "cambridge-18-test-1-task-2",
  "source": "where the essay and its band come from",
  "taskNo": 2,
  "testType": "academic",
  "prompt": "the task question",
  "essay": "the essay text",
  "examinerBand": 6.5,
  "examinerCriteria": { "taskResponse": 6, "coherenceCohesion": 7, "lexicalResource": 6.5, "grammaticalRange": 6.5 }
}
```

`examinerCriteria` is optional. Academic Task 1 essays also need `imageDescription` (the chart in words), because the script sends no images. Options: `--dir eval/samples` (the 2 committed samples, whose bands are only the author's estimate, so they test the script, not the grader), `--providers gemini,zai`, `--limit 10`, `--pause-ms 6000` (pause between requests, default 4000, for free-tier rate limits) and `--dry-run` (only checks the files). Target before launch: MAE of 0.5 band or less on 30-50 essays. Results: not measured yet.

## Checks

```
pnpm lint        # ESLint
pnpm typecheck   # TypeScript
pnpm test        # unit tests (Vitest)
pnpm test:e2e    # end-to-end tests (Playwright)
```

Before the first e2e run, install the browser once: `pnpm exec playwright install chromium`.

The e2e tests start their own dev server on port 3100 with `E2E_MOCK_AUTH=1`, which swaps Supabase for a fake sign-in and in-memory stores, and serves tests straight from `content/samples/`. They need no Supabase project and can run while `pnpm dev` is running. Mock auth refuses to start in production or on Vercel.

## Project layout

```
app/                 routes: landing, login, auth callback, onboarding, dashboard, reports, skill pages
components/          UI components (components/ui is shadcn/ui)
lib/auth/            current user, sign-in and sign-out (Supabase or e2e mock)
lib/db/              Supabase client and queries
lib/profile/         profile validation (Zod)
lib/i18n/            English and Bangla UI text
lib/content/         test content schemas (Zod) and import logic
lib/scoring/         answer checking and raw score -> band (approximate tables)
lib/attempts/        attempt types and progress status
lib/reading/         Reading screen helpers (highlights, gaps, answers)
lib/listening/       Listening player helpers (skips, volume, Exam review limit)
lib/writing/         word count and Writing task loading
content/samples/     2 original sample tests per skill (committed)
content-private/     your question bank (git-ignored)
scripts/             import-content.ts, eval-grading.ts
supabase/migrations/ SQL migrations (never edit the database by hand)
eval/samples/        2 original sample essays for eval-grading (committed)
eval/essays/         your essays with examiner bands (git-ignored)
eval/results/        eval-grading results
tests/unit/          Vitest tests
tests/e2e/           Playwright tests
```

## Privacy

Your profile and test attempts are stored in Supabase and protected by row-level security, so only you can read them. Charts you upload for a custom Writing question go to a private storage folder only you can read. In Practice mode, a word you look up is sent on its own to the free dictionaryapi.dev service. When AI grading is added, essays and recordings will be sent to Google, Z.ai or OpenRouter for grading, and free tiers may use that data for training.
