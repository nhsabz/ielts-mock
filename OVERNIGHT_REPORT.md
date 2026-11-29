# Overnight report: Prompts 2–4

Branch: `overnight/prompts-2-4` (made from `main`). Nothing was pushed, nothing touched your Supabase project, and `.env.local` and `Homework_Solutions_Word_Problems.pptx` were not committed.

| Commit | Prompt |
| --- | --- |
| `fcdea4e` Add content system: schemas, tables, import script and samples | 2 |
| `41589c9` Add Reading practice with server-side scoring | 3 |
| `2b7b82e` Add Writing practice with pending submissions | 4 |
| (this file) Add overnight report | — |

Final state: `pnpm lint`, `pnpm typecheck`, `pnpm test` (105 unit tests), `pnpm test:e2e` (8 tests: 4 flows × desktop and 360 px phone) and `pnpm build` all pass. Nothing is failing or left unfinished from Prompts 2–4. Prompt 5 was not started.

## What was built

### Prompt 2: content system
- **Content format:** Zod schemas for all four skills in `lib/content/schema.ts`, documented in `CONTENT_FORMAT.md`.
  - Supports all 18 Reading/Listening question types.
  - Checks include: 3 passages for Reading and 4 parts for Listening, questions numbered in order, word limits on gap-fill groups, an image for labelling groups and for Academic Task 1.
- **Database** (`20261201010000_create_content.sql`):
  - Tables `tests`, `test_parts`, `question_groups`, `questions`.
  - A separate `question_answers` table that signed-in users cannot read at all.
  - A private `content` storage bucket.
  - An `import_test()` function that replaces a test in one transaction, so re-importing never duplicates.
- **Import script:** `pnpm import-content [--dir <folder>] [--dry-run]`.
  - Validates every file and checks every media file exists. If any file has a problem, it imports nothing.
  - Uploads media, then calls `import_test`.
  - Unit-tested with a mocked client. Never run against a real project.
- **8 original samples** in `content/samples/` (2 per skill), all with `source: "original sample"`.
  - Together they use all 18 question types.
  - Listening audio is 8 WAV files made with Windows text-to-speech.
- `.env.example` now lists `SUPABASE_SERVICE_ROLE_KEY`.

### Prompt 3: Reading practice
- **Library** at `/reading`: filters for test type, difficulty and status, plus a best band on each card.
- **Start page** with instructions and a choice of Practice (timer optional) or Exam (strict countdown, auto-submit).
- **Test screen**, styled like the computer-delivered test:
  - Resizable passage and question panes on desktop (drag or arrow keys); Passage/Questions tabs on phones.
  - Question widgets for every type, and a navigator with answered and flagged states.
  - Highlighting, a text-size control, and in Practice only, notes and word meanings.
  - Countdown or stopwatch.
  - Autosave every 10 s and when the page is hidden, plus a copy on the device after every change.
- **Scoring only on the server** (`lib/scoring/`).
  - Answer keys are read with the service-role key.
  - The band tables carry a comment saying they are approximate, not official.
- **Result page** `/results/[attemptId]`:
  - Band, score, accuracy, time and mode.
  - Breakdown by passage and by question type, with a Focus tag below 60%.
  - Answer sheet and question review.
- **`attempts` table** (`20261201020000_create_attempts.sql`): users can start attempts and autosave answers, but column grants stop them from writing scores, `submitted_at` or timing.

### Prompt 4: Writing practice
- **Library** at `/writing`, plus a start page with Timed (60 min, auto-submit) or Untimed (stopwatch).
- **Test screen:**
  - Task 1 / Task 2 tabs, with the prompt and chart beside the answer (Question/Answer tabs on phones).
  - Live word count with a progress bar to 150/250 and a tick when the minimum is reached.
  - Autosave.
- **Submit dialog** showing time spent, words per task, and warnings for empty or short tasks.
- **`writing_submissions` table** (`20261201030000_create_writing.sql`): rows are saved with status `pending` by `submit_writing_attempt()`, which also closes the attempt in the same transaction. No grading yet.
- **Custom question** at `/writing/custom`: paste any Task 1 or Task 2 prompt, optionally upload a chart for Task 1, and write.
  - Uploads go to a private `user-uploads` bucket.
  - Each user can only use their own folder; the limit is 4 MB, PNG/JPG/WebP.
- **Result page** for Writing shows each essay, its word count, a below-minimum warning and "Waiting for grading".

## Decisions I made for you

**Data and security**
1. **Answers live in their own table** (`question_answers`) that signed-in users cannot read. Marking uses the service-role client.
   - This means `SUPABASE_SERVICE_ROLE_KEY` is needed at **runtime** (in `.env.local` and on Vercel), not only for imports.
   - It is used only in server code (`lib/db/supabase-admin.ts`).
2. **Content is readable by signed-in users only.** Anonymous visitors can't list tests.
3. **Only the server can submit.**
   - Reading: the server checks the answers, then writes the score with the service role, limited to the user's own open attempt.
   - Writing: submission goes through the `submit_writing_attempt()` SQL function (security definer, checks `auth.uid()`). Writing needs no service role.
4. **Extra columns in `writing_submissions`** beyond SPEC's list: `user_id` (for RLS), `min_words`, `image_path` (stored as `"<bucket>/<path>"`) and `created_at`. Status values are `pending / grading / graded / failed`, ready for Prompt 5.
5. **Upload limit is 4 MB, not 5 MB.** Vercel caps request bodies at 4.5 MB. `serverActions.bodySizeLimit` is set to `4.5mb` in `next.config.ts`.

**Scoring**

6. **Short tests are scaled to 40.** The samples have 10–17 questions, so raw scores are scaled to 40 before the band table is applied. The result page says so.
7. **"Choose TWO letters" questions:** both letters are stored under the first question number, and each correct letter earns one mark.
8. **Text answers** ignore capitals, extra spaces and punctuation around the answer, and accept any listed alternative. An answer over the word limit is marked wrong.

**Test screens**

9. **What each mode allows in Reading:**
   - Timed Practice shows "Time is up" and keeps counting overtime instead of auto-submitting. Only Exam auto-submits.
   - Highlighting works in both modes.
   - Notes and word meanings are Practice only.
10. **Writing uses Timed/Untimed instead of Practice/Exam,** as BUILD_GUIDE says. Internally Timed is stored as mode `exam` and Untimed as `practice`.
11. **Word meanings come from the free dictionaryapi.dev** (English only); only the word itself is sent. Bangla meanings are left for the AI features. In e2e/mock mode a fixed sample meaning is returned.
12. **Device copy wins on reload.** It is written after every change, so it is never older than the last server save. It is deleted on submit.
13. **The test screens render only in the browser** (`next/dynamic` with `ssr: false`), because they restore the device copy and run a clock. The clock uses the server's time, so a wrong phone clock doesn't matter.
14. **Submitting replaces the test page in browser history,** so Back doesn't return to a finished test. Opening a submitted test sends you to its result.

**Writing details**

15. **Word count rule:** anything between spaces that contains a letter or digit counts as one word ("well-known", "10%" and "don't" are each one word).
16. **A custom question is one task per attempt.** The prompt and image path are stored in the attempt's `state`.

**Content and tooling**

17. **Sample Listening audio** is WAV (about 4.3 MB in total) from Windows text-to-speech, and the speaker labels are read aloud. Swap in real recordings in `content-private/` later.
18. **The import script needs Node 22.18 or newer** (built-in TypeScript). It ignores a Node warning with `--disable-warning=MODULE_TYPELESS_PACKAGE_JSON`.
19. **Test changes:**
    - The Prompt 1 onboarding e2e test now looks for a level-1 heading containing "Reading", because the Reading placeholder became the library.
    - Playwright's assertion timeout is now 15 s, because the dev server compiles each route on first visit. No assertion was removed or loosened.
20. **Left as they are:**
    - `supabase/config.jsonc` is as the CLI generated it.
    - The test-type list (`academic`/`general`) is defined in both `lib/content/schema.ts` and `lib/profile/schema.ts`.

## Run these in the morning

You are already on the branch. To see what changed:
```powershell
git log --oneline main..overnight/prompts-2-4
```

1. Apply the 3 new migrations to your Supabase project:
   ```powershell
   pnpm supabase db push --remote
   ```
2. Add the service-role key to `.env.local`. Get it from Supabase → Project Settings → API Keys → secret key (`sb_secret_...`). Paste it into the file yourself, never into chat:
   ```
   SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
   ```
3. Import the sample tests:
   ```powershell
   pnpm import-content --dir content/samples
   ```
4. Start the app:
   ```powershell
   pnpm dev
   ```
5. Optionally run the checks yourself:
   ```powershell
   pnpm lint; pnpm typecheck; pnpm test; pnpm test:e2e; pnpm build
   ```
6. When you're happy, merge and push:
   ```powershell
   git switch main; git merge overnight/prompts-2-4; git push
   ```
7. On Vercel, add `SUPABASE_SERVICE_ROLE_KEY` to the project's environment variables before deploying.

## What to test by hand (with real Supabase)

The e2e tests use mock auth and in-memory data, so these paths have **not** been run against a real Supabase project:

- [ ] `pnpm import-content --dir content/samples` succeeds and the 8 tests appear in the `tests` table.
- [ ] `/reading`: both sample tests show; filters work.
- [ ] Reading Practice: answer a few questions, wait 10 s and reload. Answers and highlights are still there. Try the "Meaning" button on a word (real dictionaryapi.dev call).
- [ ] Submit: the result page shows a band and a correct answer sheet. In Supabase, `attempts.raw_score` is set, and `question_answers` cannot be read from the browser.
- [ ] Reading Exam mode: the countdown shows (no need to wait 60 minutes).
- [ ] The diagram image in Reading test 1 (passage 3) and the chart in Writing test 1 load. They use signed URLs from the private `content` bucket.
- [ ] Writing: write both tasks, submit, and check that `writing_submissions` has 2 rows with status `pending`.
- [ ] Writing custom question with a chart: the image uploads to `user-uploads/<your user id>/...` and shows on the screen and the result page.
- [ ] On your phone (or DevTools at 360 px): Passage/Questions and Question/Answer tabs, the navigator and the submit dialog.
- [ ] Bangla UI (set language to Bangla in onboarding): check that the new Bangla text reads naturally.

## Things worth knowing

- **Previous pages stay mounted.** With Cache Components, Next keeps recently visited pages in a hidden `<Activity>`, so earlier pages can still be in the DOM after you navigate. The e2e tests pick visible elements for this reason. It isn't a bug.
- **Harmless Windows warning.** e2e runs on Windows sometimes print `EPERM ... rename ... app-paths-manifest.json`. It's a Turbopack file-lock warning and the tests still pass.
- **Not done yet (Prompt 5):**
  - Writing grading.
  - The `grading_jobs` table and worker.
  - The cron sweep.
- **Not done yet (later prompts):** Listening, Speaking and the progress dashboard. The Listening samples are already in place for when the Listening UI is built.
