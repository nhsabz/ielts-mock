import type { Lesson } from "../types";

export const listeningLessons: Lesson[] = [
  {
    slug: "listening-form-completion",
    skill: "listening",
    title: { en: "Form completion", bn: "Form completion" },
    summary: {
      en: "Fill in a form with facts you hear: names, numbers, dates, prices and addresses. It usually comes in Part 1, so it is where you collect easy marks.",
      bn: "শুনে একটি form-এ তথ্য লিখতে হয়: নাম, number, তারিখ, দাম, ঠিকানা। সাধারণত Part 1-এ আসে, তাই এখান থেকে সহজে নম্বর তোলা যায়।",
    },
    minutes: 6,
    points: [
      {
        en: "Read the word limit first. \"NO MORE THAN TWO WORDS AND/OR A NUMBER\" means up to two words plus one number.",
        bn: "আগে word limit পড়ুন। \"NO MORE THAN TWO WORDS AND/OR A NUMBER\" মানে সর্বোচ্চ দুইটি word আর একটি number।",
      },
      {
        en: "A number written in digits counts as a number, not a word. A hyphenated word (step-mother) counts as one word.",
        bn: "Digit-এ লেখা number একটি number হিসেবে গোনা হয়, word হিসেবে নয়। Hyphen দেওয়া word (step-mother) একটি word।",
      },
      {
        en: "Before the audio starts, guess what each gap needs: a name, a number, a date, a place?",
        bn: "Audio শুরুর আগেই ভাবুন প্রতিটি gap-এ কী লাগবে: নাম, number, তারিখ, নাকি জায়গা?",
      },
      {
        en: "Speakers often correct themselves (\"Tuesday… sorry, Wednesday\"). Write the final answer.",
        bn: "Speaker প্রায়ই নিজের কথা ঠিক করে (\"Tuesday… sorry, Wednesday\")। শেষ উত্তরটিই লিখুন।",
      },
      {
        en: "Phone numbers: \"oh\" means 0, \"double six\" means 66, \"triple eight\" means 888.",
        bn: "Phone number-এ \"oh\" মানে 0, \"double six\" মানে 66, \"triple eight\" মানে 888।",
      },
      {
        en: "Dates can be written several ways (6th September, 6 Sept, September 6). Any correct form is accepted.",
        bn: "তারিখ কয়েকভাবে লেখা যায় (6th September, 6 Sept, September 6)। সঠিক যেকোনো format গ্রহণযোগ্য।",
      },
    ],
    steps: [
      { en: "Read the form title and headings to know the situation.", bn: "Form-এর title আর heading পড়ে পরিস্থিতি বুঝুন।" },
      { en: "Underline the word before and after each gap.", bn: "প্রতিটি gap-এর আগের ও পরের word underline করুন।" },
      { en: "Predict the type of answer for each gap.", bn: "প্রতিটি gap-এ কোন ধরনের উত্তর আসবে, আন্দাজ করুন।" },
      { en: "Listen, write quickly, and move on if you miss one.", bn: "শুনুন, দ্রুত লিখুন; কোনোটা miss হলে পরেরটায় চলে যান।" },
      { en: "Check spelling, capital letters for names, and the word limit.", bn: "Spelling, নামের capital letter আর word limit check করুন।" },
    ],
    example: {
      title: { en: "Spelling a name", bn: "নামের spelling" },
      lines: [
        "Agent: Could you spell your surname, please?",
        "Caller: Yes, it's H-O-S-S-A-I-N.",
        "Answer: Hossain",
      ],
    },
    mistakes: [
      { en: "Writing more words than the limit allows. The answer is marked wrong even if it is correct.", bn: "Word limit-এর বেশি লেখা। উত্তর ঠিক হলেও ভুল ধরা হয়।" },
      { en: "Spelling a common word wrongly (\"accomodation\"). Spelling counts.", bn: "সাধারণ word ভুল বানানে লেখা (\"accomodation\")। Spelling-এ নম্বর কাটে।" },
    ],
    questionTypes: ["form_completion", "note_completion", "table_completion"],
    handouts: ["listening-form-completion.pdf"],
  },
  {
    slug: "listening-multiple-choice",
    skill: "listening",
    title: { en: "Multiple choice", bn: "Multiple choice (MCQ)" },
    summary: {
      en: "Choose the right option from three (sometimes more). Used in Parts 2, 3 and 4. The trap: you will often hear every option mentioned.",
      bn: "তিনটি (কখনো বেশি) option থেকে সঠিকটি বাছতে হয়। Part 2, 3 ও 4-এ আসে। ফাঁদ হলো: প্রায় সব option-ই audio-তে শোনা যায়।",
    },
    minutes: 5,
    points: [
      {
        en: "Questions follow the order of the audio.",
        bn: "প্রশ্নগুলো audio-র ক্রম অনুযায়ী আসে।",
      },
      {
        en: "The audio uses paraphrases. \"Cheap\" in the option may be \"didn't cost much\" in the recording.",
        bn: "Audio-তে paraphrase থাকে। Option-এর \"cheap\" audio-তে \"didn't cost much\" হতে পারে।",
      },
      {
        en: "Wrong options (distractors) are mentioned too, then ruled out: \"We thought about the museum, but…\".",
        bn: "ভুল option (distractor)-ও বলা হয়, তারপর বাদ দেওয়া হয়: \"We thought about the museum, but…\"।",
      },
      {
        en: "For \"choose TWO\" questions, the two answers can come in any order.",
        bn: "\"Choose TWO\" প্রশ্নে দুটি উত্তর যেকোনো ক্রমে লেখা যায়।",
      },
    ],
    steps: [
      { en: "Underline the key words in the question, not just the options.", bn: "শুধু option নয়, প্রশ্নের key word-ও underline করুন।" },
      { en: "Think of synonyms for each option.", bn: "প্রতিটি option-এর synonym ভাবুন।" },
      { en: "Listen for words like \"but\", \"actually\" and \"in the end\": the answer often follows them.", bn: "\"but\", \"actually\", \"in the end\" এর মতো word খেয়াল করুন: উত্তর প্রায়ই এগুলোর পরে আসে।" },
      { en: "Cross out options as they are ruled out.", bn: "যে option বাদ পড়ে, তা কেটে দিন।" },
    ],
    mistakes: [
      { en: "Choosing the first option you hear.", bn: "প্রথম যে option শুনলেন, সেটাই বেছে নেওয়া।" },
      { en: "Leaving a question blank. There is no negative marking, so always guess.", bn: "প্রশ্ন ফাঁকা রাখা। Negative marking নেই, তাই সবসময় একটা উত্তর দিন।" },
    ],
    questionTypes: ["mcq_single", "mcq_multiple"],
    handouts: ["listening-multiple-choice.pdf"],
  },
  {
    slug: "listening-sentence-completion",
    skill: "listening",
    title: { en: "Sentence completion and gap fill", bn: "Sentence completion ও gap fill" },
    summary: {
      en: "Complete sentences or notes with words from the recording. The words you write must fit the sentence grammatically.",
      bn: "Audio থেকে word নিয়ে sentence বা note সম্পূর্ণ করতে হয়। লেখা word-কে sentence-এর grammar-এর সাথে মিলতে হবে।",
    },
    minutes: 5,
    points: [
      {
        en: "Use the exact words you hear. Don't change their form unless the sentence needs it.",
        bn: "যে word শুনবেন, ঠিক সেটাই লিখুন। Sentence না চাইলে word-এর form বদলাবেন না।",
      },
      {
        en: "Check the grammar around the gap: after \"a\" you need a singular noun; after \"to\" often a verb.",
        bn: "Gap-এর আশেপাশের grammar দেখুন: \"a\"-এর পরে singular noun, \"to\"-এর পরে প্রায়ই verb লাগে।",
      },
      {
        en: "The sentence in the question is a paraphrase of what you hear, so listen for the idea, not the same words.",
        bn: "প্রশ্নের sentence আসলে audio-র paraphrase, তাই একই word নয়, একই idea শুনুন।",
      },
      {
        en: "Plurals matter: \"chocolate\" or \"chocolates\" may both be accepted, but \"bike\" for \"bikes\" may not.",
        bn: "Plural গুরুত্বপূর্ণ: কোথাও দুটোই চলে, কিন্তু \"bikes\"-এর জায়গায় \"bike\" ভুল হতে পারে।",
      },
    ],
    steps: [
      { en: "Read the sentences and predict the word type (noun, verb, number).", bn: "Sentence পড়ে word-এর ধরন (noun, verb, number) আন্দাজ করুন।" },
      { en: "Listen for synonyms of the words around the gap.", bn: "Gap-এর আশেপাশের word-এর synonym শুনুন।" },
      { en: "Write, then read the full sentence to check it makes sense.", bn: "লিখে পুরো sentence পড়ে দেখুন অর্থ ঠিক আছে কি না।" },
    ],
    mistakes: [
      { en: "Writing a word that is in the sentence already.", bn: "Sentence-এ আগে থেকেই থাকা word আবার লেখা।" },
      { en: "Ignoring \"ONE WORD ONLY\" and writing two.", bn: "\"ONE WORD ONLY\" উপেক্ষা করে দুটি word লেখা।" },
    ],
    questionTypes: ["sentence_completion", "summary_completion", "flow_chart_completion"],
    handouts: ["listening-sentence-completion.pdf"],
  },
];
