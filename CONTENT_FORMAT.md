# Content format

Every test is one JSON file. The import script checks each file against the Zod schemas in [lib/content/schema.ts](lib/content/schema.ts) and then loads it into Supabase.

- Put your own tests in `content-private/` (git-ignored, never committed). Any folder layout works.
- The only tests in the public repo are the samples in [content/samples/](content/samples/), 2 per skill. Use them as templates.
- Images and audio go next to the JSON file, usually in a `media/` folder. Paths in the JSON are relative to the JSON file.

## Importing

```
pnpm import-content --dry-run                  # check content-private/ without importing
pnpm import-content                            # import content-private/
pnpm import-content --dir content/samples      # import the samples
```

The script needs `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`. If any file has a problem, it lists every problem and imports nothing. Running it again replaces each test by `id`, so it never duplicates.

To hide a test, set `"published": false` and import again.

## Fields every test has

| Field | Required | Notes |
|---|---|---|
| `id` | yes | Unique slug: lowercase letters, numbers, dashes, e.g. `cam-style-reading-3`. Used in URLs. |
| `skill` | yes | `reading`, `listening`, `writing` or `speaking` |
| `title` | yes | Up to 120 characters |
| `type` | yes | `academic` or `general` |
| `difficulty` | yes | `easy`, `medium` or `hard` |
| `source` | yes | Where it came from (book, website, "original"). Lets you remove a test quickly if asked. |
| `published` | no | Default `true` |
| `durationMin` | no | Defaults: Reading 60, Listening 30, Writing 60, Speaking 14 |

## Reading

Exactly 3 `passages`, each with a `title`, the passage `text` (use `\n\n` between paragraphs) and question `groups`.

## Listening

Exactly 4 `parts`, each with an `audio` file (mp3, wav, m4a or ogg), an optional `transcript` (shown after submit) and question `groups`.

## Question groups (Reading and Listening)

Questions are numbered 1, 2, 3… in order across the whole test (up to 40).

| Field | Notes |
|---|---|
| `type` | One of the types below |
| `instructions` | Shown above the group, as in the real test |
| `questions` | List of `{ "number", "text", "answers" }`; MCQ single questions also have `options` |
| `options` | Shared choices as `{ "key", "text" }`, for matching, MCQ multiple and labelling with a box of letters |
| `wordLimit` | Required for typed answers: `{ "maxWords": 2, "allowNumber": true }` means "NO MORE THAN TWO WORDS AND/OR A NUMBER" |
| `context` | Text for summaries, notes, tables, forms and flow-charts. Mark each gap with its number in square brackets, e.g. `[14]`. Tables use `|` between cells and one row per line. |
| `image` | Required for diagram, plan and map labelling |
| `choose` | MCQ multiple only: how many letters to choose |

`answers` is a list of every accepted answer. Typed answers are compared ignoring capitals, extra spaces and surrounding punctuation, so list real alternatives only, e.g. `["fertiliser", "fertilizer"]`, `["35", "35 degrees"]`. An answer longer than the word limit is marked wrong.

| Type | How students answer | `answers` contains |
|---|---|---|
| `tfng` | TRUE / FALSE / NOT GIVEN | `"TRUE"`, `"FALSE"` or `"NOT GIVEN"` |
| `ynng` | YES / NO / NOT GIVEN | `"YES"`, `"NO"` or `"NOT GIVEN"` |
| `matching_headings`, `matching_information`, `matching_features`, `matching_sentence_endings` | pick from `options` | option key, e.g. `"iii"` or `"B"` |
| `mcq_single` | pick one of the question's `options` | option key |
| `mcq_multiple` | pick `choose` letters from `options` | the full set of correct keys, repeated on every question of the group (one mark per question) |
| `sentence_completion`, `summary_completion`, `note_completion`, `table_completion`, `form_completion`, `flow_chart_completion`, `short_answer` | type words | accepted spellings |
| `diagram_labelling`, `plan_labelling`, `map_labelling` | type words, or pick a letter if the group has `options` | accepted spellings or option key |

Example group:

```json
{
  "type": "sentence_completion",
  "instructions": "Complete the sentences below. Choose NO MORE THAN TWO WORDS from the passage for each answer.",
  "wordLimit": { "maxWords": 2, "allowNumber": false },
  "questions": [
    { "number": 4, "text": "The rotting hyacinth turns into a rich ________ for young plants.", "answers": ["compost"] }
  ]
}
```

## Writing

```json
{
  "task1": { "prompt": "The chart below shows…", "image": "media/chart.png", "minWords": 150 },
  "task2": { "prompt": "Some people believe…", "minWords": 250 }
}
```

Academic Task 1 needs an `image`. General Training Task 1 is a letter, with no image.

Each task can have an optional `modelAnswer` (a sample answer, 50 to 12,000 characters). It is stored in a column students can't read and is shown on the result page only after they submit.

## Speaking

```json
{
  "part1": { "questions": ["Where is your home town?", "…"] },
  "part2": { "topic": "Describe a useful skill…", "bullets": ["what the skill is", "…"], "finalLine": "and explain why…" },
  "part3": { "questions": ["What skills should schools teach?", "…"] }
}
```

Part 1 needs 4–12 questions, Part 2 needs 2–5 bullets, and Part 3 needs 3–8 questions.

## Getting help converting a test

Give Claude Code a text file of a test and ask it to convert it to this format in `content-private/`. Then run `pnpm import-content --dry-run` to check it.
