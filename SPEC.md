# SPEC.md — IELTS Practice (working name)

A free, open-source IELTS preparation web app. Students practise all four skills, get instant band scores and AI feedback, see their weak areas, and follow a study plan. Built for students in Bangladesh first (English + Bangla), usable by anyone.

- **Free for everyone:** no paid plans, no ads, no paywalls.
- **Open source:** code on GitHub (AGPL-3.0). The question bank lives in Supabase, not in the repo.
- **AI:** free APIs only (Gemini → Z.ai GLM-4.7-Flash → OpenRouter `:free`), with an optional "use your own key".
- **Scores are estimates**, clearly labelled as not official IELTS results.

---

## 1. Users and goals

| User | Goal |
|---|---|
| IELTS candidate (main user) | Practise, get a realistic band, know exactly what to fix next |
| Bangla-speaking beginner | Understand feedback and lessons in Bangla |
| Contributor | Add tests, fix answer keys, improve prompts via GitHub |
| Admin (you) | Import tests, review reported questions, watch API usage |

**Success measures:** weekly active users, tests completed per user, AI grading within ±0.5 band of examiner scores (see §7).

---

## 2. Release plan

### MVP
1. Sign up / log in (email magic link, Google) + onboarding
2. Content system + import script
3. Reading practice (all question types) with instant scoring
4. Writing practice (Task 1 + Task 2, custom prompts)
5. AI writing grading (free API chain, queue, Bangla explanations)
6. Results, My Reports, dashboard

### Version 2
7. Listening practice
8. Speaking practice with AI grading (audio → Gemini)
9. Diagnostic test + AI study plan + Today's tasks
10. Vocabulary flashcards (spaced repetition), XP, streaks, daily goals
11. AI tutor chat

### Version 3
12. Full 4-skill mock test (~165 min)
13. Question-type drills + weak-spot tracker
14. Live AI speaking partner (real-time voice, minutes limited per day)
15. Grammar lessons (bilingual), Word dictation, Typing speed test
16. Leaderboard (opt-in), PDF report download, handwritten essay upload (OCR)
17. Admin panel: content management, reported questions, usage dashboard

---

## 3. Features in detail

### 3.1 Auth and onboarding
- Email magic link + Google sign-in (Supabase Auth).
- Onboarding (first login): target band (5.0–9.0, step 0.5), exam date (optional), Academic or General Training, feedback language (English / Bangla).
- Profile page: edit the above, display name, delete account (deletes all data).

### 3.2 Dashboard
- Greeting, exam-date countdown, target band vs current estimate.
- Four skill cards: latest band per skill, "Practise" button.
- Practice minutes (last 7 days), last 5 results.
- Weak question types (Reading/Listening, last 90 days) with "Practise this" links.
- v2: Today's tasks (from study plan), streak, XP.

### 3.3 Content library (all skills)
- Library page per skill: filter by Academic/General, difficulty (Easy/Medium/Hard), source/series, status (Not started / In progress / Completed).
- Each test card: title, difficulty, duration, status, best score.

### 3.4 Reading
- Instructions page → mode choice:
  - **Practice:** timed (60 min) or untimed; click a word → meaning (English + Bangla, AI-generated and cached); highlight text; notepad; resizable panes.
  - **Exam:** strict 60-min countdown, auto-submit, flag for review, question navigator, text size control.
- Test screen: passage + questions side by side (desktop), tabs (mobile); Part 1/2/3 tabs with answered counts; numbered navigator; autosave every 10 s.
- Question types (shared with Listening): TFNG, YNNG, matching headings, matching information, matching features, matching sentence endings, MCQ (single), MCQ (multiple), sentence / summary / note / table / form / flow-chart completion, diagram / plan / map labelling, short answer.
- Submit confirmation → server-side scoring (case-insensitive, accepted alternatives, word-limit check) → band via standard Academic / General conversion tables.

### 3.5 Listening (v2)
- Sound check before start.
- **Practice:** audio player with ±10 s skip, speed 0.5×–2×, scrubber; transcript shown after submit.
- **Exam:** each part plays once, volume only, 2-minute final review.
- Same question types, scoring rules (spelling must be exact), and result page as Reading.

### 3.6 Writing
- Instructions page → Timed (60 min, auto-submit) or Untimed (stopwatch).
- Task 1 / Task 2 tabs; prompt (with chart image for Academic Task 1) + answer; live word count with progress to 150 / 250; tick when minimum reached; autosave.
- Submit confirmation: time spent, words per task.
- **Custom question:** paste any Task 1/Task 2 prompt (upload a chart image for Task 1) and write an answer.

### 3.7 AI writing grading
- Submission creates a grading job; worker grades it (see §5). Result usually within 1 minute.
- Output per task: band for each criterion (Task Achievement/Response, Coherence & Cohesion, Lexical Resource, Grammatical Range & Accuracy), task band, evidence quotes.
- Overall writing band: (Task 1 + 2 × Task 2) / 3, rounded the official way.
- Inline error highlights in the essay → click shows correction, reason, criterion.
- Top 3 fixes (with Bangla explanation if chosen), an improved version of 1–2 weak paragraphs.
- Shows which AI provider graded it + "AI estimate, not official" note. "Regrade" button if grading failed.

### 3.8 Speaking (v2)
- Mic test page.
- Part 1 (4–6 questions), Part 2 cue card (1 min prep timer, up to 2 min recording), Part 3 (4–5 questions). Questions shown as text and read aloud (browser text-to-speech).
- Each answer recorded in the browser and uploaded to private storage.
- Grading: Gemini with audio input → transcript + bands for Fluency & Coherence, Lexical Resource, Grammatical Range & Accuracy, Pronunciation, with evidence. Fallback: free speech-to-text → text grading, pronunciation marked "not assessed".
- Result: bands, transcript with highlighted errors, better phrasings, top 3 fixes, playback of each answer.
- Custom cue card mode.

### 3.9 Results and reports
- Result page (all skills): band, score/accuracy (R/L), time taken, XP earned.
- Tabs: **Breakdown** (by part, by question type, "Focus" tag on weak ones) · **Answer sheet** (your answer vs correct) · **Question review** (full question, correct/incorrect, AI explanation on request: why + where in the passage) · **Report a problem** per question.
- My Reports: all results, filters by skill/date, best band, tests this week.
- v3: download any result as PDF.

### 3.10 Diagnostic and study plan (v2)
- ~20-min diagnostic: 10 grammar/vocab questions, short reading, short listening, 10-min Task 2, one cue card.
- Output: estimated band range per skill + weak areas.
- AI-generated study plan: weekly goals and daily tasks linked to real tests in the app, based on target band, exam date and weak areas. Regenerate any time.

### 3.11 Vocabulary (v2)
- Topic decks (education, environment, technology, health, work, …) by level.
- Flashcards: word, meaning (English + Bangla), example sentence; ratings Again / Hard / Good / Easy; SM-2 spaced repetition; "due today" count.
- "Save word" from reading passages and listening transcripts.

### 3.12 Motivation (v2)
- XP for completed activities, daily streak with calendar, editable daily goals (minutes, questions, tasks).
- v3: opt-in leaderboard (weekly XP).

### 3.13 AI tutor chat (v2)
- Streaming chat; knows the user's profile, recent results and study plan.
- Modes: explain a concept, review a mistake (paste an answer), build a strategy. English or Bangla.

### 3.14 Settings
- Language (English / Bangla UI), dark mode, daily goals.
- Optional own API key (Gemini or OpenRouter), stored encrypted, used first for this user.
- Export my data (JSON), delete account.

---

## 4. Data model (main tables)

| Table | Key fields |
|---|---|
| `profiles` | user_id, display_name, target_band, exam_date, test_type, language, xp, streak |
| `tests` | id, skill, type (academic/general), title, difficulty, source, duration_min, published |
| `test_parts` | id, test_id, part_no, passage_text / audio_path / prompt / image_path |
| `question_groups` | id, part_id, type, instructions, word_limit, options (json) |
| `questions` | id, group_id, number, text, answers (json: accepted alternatives) |
| `attempts` | id, user_id, test_id, mode, started_at, submitted_at, answers (json), raw_score, band, time_spent |
| `writing_submissions` | id, attempt_id, task_no, prompt, essay, word_count, status |
| `speaking_recordings` | id, attempt_id, part_no, question, audio_path, duration |
| `grading_jobs` | id, kind (writing/speaking), ref_id, status, provider, tries, error, created_at |
| `grading_results` | id, job_id, bands (json), feedback (json), overall_band |
| `question_reports` | id, user_id, question_id, message, status |
| `vocab_cards` / `vocab_reviews` | word, meanings, example / user_id, card_id, ease, interval, due_at |
| `study_plans` / `plan_tasks` | user_id, generated_at / plan_id, date, kind, test_id, done |
| `user_api_keys` | user_id, provider, encrypted_key |

Row-level security on every user table: users only see their own rows. Content tables are read-only for users; only admins write.

---

## 5. AI design (free APIs)

- **One interface** (`lib/grading/providers.ts`) using the OpenAI-compatible chat API; providers and models in `lib/grading/config.ts`.
- **Fallback chain:** Gemini (text, images, audio) → Z.ai `glm-4.7-flash` (text) → OpenRouter `:free` models (text). Move on after 429, 5xx or timeout. Log the provider used.
- **Queue:** submissions create `grading_jobs`. After the submit response, Next.js `after()` starts the worker; a scheduled sweep (Vercel daily cron + GitHub Actions every 10 min) picks up stuck or failed jobs. Jobs run one at a time to stay within free limits.
- **Fallback triggers:** HTTP 429, 5xx, or timeout.
- **Limits:** per-user daily caps (default: 10 essays, 5 speaking tests, 50 tutor messages), configurable. Users with their own key bypass the shared caps.
- **Prompts:** built from the public IELTS band descriptors; the model quotes evidence before each band; JSON output only; Bangla explanations when requested. Stored in `lib/grading/prompts/` so contributors can improve them.
- **Validation:** Zod schema for every AI response; retry once on invalid JSON; mark failed after the chain is exhausted.
- **Caching:** word meanings and question explanations are generated once and cached in the database.
- **Privacy note in the app:** essays and recordings are sent to Google / Z.ai / OpenRouter for grading; free tiers may use data for training.

---

## 6. Content

- Question bank stored in Supabase (database + private storage), imported with `scripts/import-content.ts` from the git-ignored `content-private/` folder. Format documented in `CONTENT_FORMAT.md`.
- Only small sample tests (`content/samples/`) are committed to the public repo.
- Every test has a `source` field. Admin can unpublish any test instantly.
- Answer keys checked by a second person before publishing. Users can report wrong answers.

---

## 7. Grading accuracy

- `scripts/eval-grading.ts` grades 30–50 essays (and later speaking samples) with known examiner bands using every provider.
- Report per provider: mean absolute error, % within ±0.5 band, invalid-JSON rate, average time.
- Target before launch: mean absolute error ≤ 0.5 band. Publish the numbers in the README.

---

## 8. Non-functional requirements

- **Mobile first:** every page works at 360 px width.
- **Performance:** pages load in under 2 s on 4G; reading/listening scoring under 1 s.
- **Accessibility:** keyboard navigation, labelled inputs, AA colour contrast.
- **Reliability:** autosave during tests; no answers lost if the tab closes.
- **Security:** RLS on all tables, scoring on the server, secrets only in env vars, encrypted user API keys, rate limits on API routes.
- **i18n:** all UI strings in English + Bangla (Bangla script, English technical words kept in English).
- **Testing:** unit tests for logic, Playwright e2e for main flows, CI on every pull request.

---

## 9. Tech stack

Next.js (App Router) + TypeScript · Tailwind CSS + shadcn/ui · Supabase (Auth, Postgres, Storage) · Zod · Vitest + Playwright · pnpm · Vercel (hosting + cron) · GitHub Actions (CI).

---

## 10. Pages / routes

| Route | Page |
|---|---|
| `/` | Landing page (what it is, sign up) |
| `/login`, `/onboarding` | Auth and onboarding |
| `/dashboard` | Dashboard |
| `/reading`, `/listening`, `/writing`, `/speaking` | Skill libraries |
| `/[skill]/[testId]/start` | Instructions + mode choice |
| `/[skill]/[testId]/test` | Test screen |
| `/results/[attemptId]` | Result page |
| `/reports` | My Reports |
| `/writing/custom`, `/speaking/custom` | Custom prompts |
| `/diagnostic`, `/plan` | Diagnostic and study plan (v2) |
| `/vocabulary`, `/tutor` | Vocabulary, AI tutor (v2) |
| `/settings`, `/profile` | Settings and profile |
| `/admin` | Admin (v3) |

---

## 11. Out of scope (for now)

- Paid plans, payments, ads.
- Native mobile apps (the web app should work well on phones; PWA later).
- Live human teachers or classes.
- Official IELTS certification or score guarantees.
