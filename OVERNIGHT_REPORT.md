# Overnight report: Prompts 5–6, study materials and mock tests

Branch: `overnight/prompts-5-6` (made from `overnight/prompts-2-4`), pushed to GitHub. Nothing was merged. `.env.local` and `Homework_Solutions_Word_Problems.pptx` were not committed. The materials from the two Telegram zips are **not** in git: they sit in the git-ignored `content-private/` folder.

| Commit | What |
| --- | --- |
| `d304e89` Rename the app to OpenMock | your request |
| `1b4c984` Add AI grading for Writing with a queue and fallback providers | Prompt 5 |
| `efcb0c6` Show Writing sample answers after submitting | mock tests |
| `136ab7f` Add a Study section with bilingual lessons | study materials |
| `0cc542f` Add reports page and progress dashboard | Prompt 6 |
| (this file) Update overnight report | — |

Final state: `pnpm lint`, `pnpm typecheck`, `pnpm test` (142 unit tests), `pnpm test:e2e` (17 passed, 1 skipped, desktop and 360 px phone) and `pnpm build` all pass.

## Open the pull requests (I can't: `gh` isn't signed in)

1. https://github.com/nhsabz/ielts-mock/pull/new/overnight/prompts-2-4 (base `main`)
2. https://github.com/nhsabz/ielts-mock/pull/new/overnight/prompts-5-6 (merge the first one first, or set this one's base to `overnight/prompts-2-4`)

## What was built

### Rename
The app is called **OpenMock** everywhere (UI in English and Bangla, README, SPEC, `package.json`).

### Prompt 5: AI grading for Writing
- Submitting an essay saves it and returns at once. A job goes into the `grading_jobs` table and Next.js `after()` starts the worker. A sweep (`/api/cron/grade`, protected by `CRON_SECRET`) retries stuck or failed jobs: Vercel daily (`vercel.json`) and GitHub Actions every 10 minutes (`.github/workflows/grade-sweep.yml`).
- Providers go through one OpenAI-compatible interface: Gemini → Z.ai GLM-4.7-Flash → OpenRouter `:free`. On 429, 5xx or timeout it moves to the next one, and it logs which provider graded each essay.
- Every reply is checked with Zod. Invalid JSON is retried once; after that the student sees a clear message and a "Try again" button.
- The prompt is built from the public band descriptors and makes the model quote the essay before each criterion band.
- Result page: Writing band (Task 2 counts double), band per criterion with evidence, the essay with clickable corrections, and the top 3 fixes in English and Bangla.
- Essays under 20 words get band 0 without calling the AI.
- Daily limit per student (`GRADING_DAILY_LIMIT`, default 10) so the free keys last. Essays over the limit wait and are queued by the sweep the next day.
- **Your own key** in Settings: stored encrypted (AES-256-GCM with `API_KEY_ENCRYPTION_SECRET`), never logged, and only its last 4 characters are shown. It is tried before the shared providers.

### Mock tests from `mockIelts.zip`
- The **Writing** parts of all 15 mocks are converted into `content-private/writing/bd-mock-01..15-writing.json` with their chart images. Each has `source: "mockIelts.zip (Telegram study group), Mock N, Writing"`. `pnpm import-content --dry-run` says all 15 are valid.
- The sample answers from the zip are kept as `modelAnswer`. After a student submits, the result page shows "Sample answer" under each task (never before). This needed a new column, `test_parts.model_answer`, which students can't read directly.
- The **Reading** parts of all 15 mocks are converted too (added after the night, on your go-ahead): `content-private/reading/bd-mock-01..15-reading.json`, 3 passages and 40 questions each, with 3 images in `content-private/reading/media/`. Each has `source: "mockIelts.zip (Telegram study group), Mock N, Reading"`. `pnpm import-content --dry-run` now says 30 tests are valid.
  - Answer keys come from the PDFs. I checked each one against its passage while converting, and ran every typed answer through the app's own marking code (all pass, including word limits).
  - Flow-charts, notes and tables that were images in the PDFs are typed out as text, so they work on phones and with screen readers. Where a question needs a picture (Mock 8 and 13 diagrams, Mock 14 map), the image is included as well.
  - Obvious scanning typos in passages are fixed (for example "fur" → "four", "fogs" → "frogs", a repeated sentence in Mock 15).

### Study section from the study-materials zip
- `/study`: 27 lessons (Listening 3, Reading 8, Writing 11, Speaking 5). Each has key points, steps, an example, useful phrases and common mistakes, in English and Bangla, with an English / বাংলা / Both switch that the device remembers.
- I wrote the lessons myself, using the handouts only as a guide to what Bangladeshi students are taught, so the public repo has no copied text.
- The 31 original PDF handouts are in `content-private/study/`. `pnpm import-study` uploads them to a private `study` bucket. Signed-in students see "Handout 1, 2…" links (short-lived signed URLs) on the matching lesson.
- Weak question types on a Reading result now link to the matching lesson.

### Prompt 6: reports and dashboard
- Dashboard: latest band per skill, an overall estimate with a bar towards your target, practice minutes for the last 7 days (bar chart), the last 5 results, and weak Reading/Listening question types from the last 90 days (below 60% correct, at least 3 questions) with "Practise this" and "Lesson" links.
- `/reports`: every finished test, with filters for skill and period (all, 7, 30, 90 days), your best band and tests this week. Days and weeks use Bangladesh time; weeks start on Monday.
- Fixed while testing: on a 360 px phone a long test title made the dashboard wider than the screen.

## Run these in the morning

The auto-mode safety check blocked me from changing your **remote** Supabase database, so I didn't try another way. Please run:

```powershell
pnpm supabase db push --remote
```

It applies these migrations, in order:
- `20261201010000_create_content.sql`
- `20261201020000_create_attempts.sql`
- `20261201030000_create_writing.sql`
- `20261206010000_create_grading.sql`
- `20261206020000_add_model_answers.sql`
- `20261206030000_create_study_bucket.sql`

Then add these variables to `.env.local` **and** to Vercel (Project → Settings → Environment Variables). Each is described in `.env.example`:
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase → Project Settings → API keys (the secret key). Never paste it into chat.
- `GEMINI_API_KEY`: free at https://aistudio.google.com/apikey
- `ZAI_API_KEY`: free at https://z.ai
- `OPENROUTER_API_KEY`: free at https://openrouter.ai/keys
- `CRON_SECRET`: any long random string.
- `API_KEY_ENCRYPTION_SECRET`: another long random string. Don't change it later, or saved student keys stop working.
- `GRADING_DAILY_LIMIT`: optional, default 10.

Make each random string with:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

In GitHub (repo → Settings → Secrets and variables → Actions) add `SITE_URL` (your Vercel URL) and `CRON_SECRET` (the same value as above), so the 10-minute grading sweep works.

Then import the content:

```powershell
pnpm import-content --dir content/samples
```

```powershell
pnpm import-content
```

```powershell
pnpm import-study
```

## What to test by hand (with real Supabase and real keys)

1. Write a Task 2 essay of 250+ words, submit, and check it is graded within a minute or two. The `grading_jobs` table shows which provider graded it.
2. Open a `bd-mock-NN` Writing test, submit, and check "Sample answer" appears only after submitting.
3. Take one `bd-mock-NN` Reading test (Mock 14 has a map question, Mock 13 a diagram) and check the questions and marking look right.
4. Signed in, open a lesson with handouts (for example a Writing Task 1 lesson) and open a PDF.
5. Finish a Reading test, then check the dashboard and `/reports`.
6. Add your own Gemini key in Settings and grade an essay with it.

## Not done, and why

- **Listening from the mocks:** the audio is only on Google Drive links inside the PDFs. Downloading it needs your explicit OK, so I didn't. If you want it, put the audio files in `content-private/listening/media/` and I'll convert the questions.
- **Speaking from the mocks:** they are Part 2 cue cards only. The Speaking format needs Parts 1, 2 and 3, so they don't fit yet. Speaking practice itself isn't built.
- **Listening and Speaking practice pages** are still placeholders.

## Decisions I made for you

- Writing band = (Task 1 + 2 × Task 2) / 3, rounded the official way.
- 10 graded essays per student per day by default, because the free tiers are small. This also applies to students using their own key; raise it with `GRADING_DAILY_LIMIT` if you like.
- Lessons are original writing in both languages; the PDFs stay private and only signed-in students can open them.
- "Weak" means below 60% correct with at least 3 questions, the same rule as the "Focus" tag on the result page.
- Overall estimate = average of the latest band in each skill done so far, so it says "based on N of 4 skills".
- Bangladesh time (UTC+6) for "today" and "this week".

## Things worth knowing about the mock tests

- **Copyright:** the zips came from a Telegram study group and probably include material from published IELTS books. That's why it all stays in `content-private/` and private storage, never in git. Before opening the site to the public, consider whether you have the right to show these tests. To remove one, delete its file and its row in `tests`.
- Mock 10's Task 2 question is the same as Mock 6's.
- Mock 12's sample Task 2 answer is for a different question, so I left it out.
- Mock 4's sample Task 2 answer stops halfway, so I left it out.
- Reading answer keys I changed, because the source key was clearly wrong:
  - Mock 2, Q14: the key says vii for both paragraph A and C; A is viii ("A fortunate accident").
  - Mock 15, Q18: the key says E; the aim of sociobiology is stated in paragraph I.
  - Mocks 2, 3 and 4 give TRUE/FALSE keys for "views of the writer" questions; they are YES/NO questions, so I used YES/NO.
- Reading questions I had to reshape to fit the app (one answer per question number):
  - Mock 10, Q13 asks for TWO letters in one box. It is now a single choice between pairs ("faith and energy" is correct).
  - Mock 13, Q33 and Q35 each had two blanks for one mark. They are now one blank each with a three-word limit ("Jupiter and Saturn", "sensors and circuits", either order).
- Some passages had no title in the PDF, so I gave them plain ones (for example "Deafhood", "Forests in Europe"), avoiding titles that would give away a "best title" question.

---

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
