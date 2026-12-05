import type { Lesson } from "../types";

export const readingLessons: Lesson[] = [
  {
    slug: "reading-test-format",
    skill: "reading",
    title: { en: "The Reading test at a glance", bn: "এক নজরে Reading test" },
    summary: {
      en: "60 minutes, 3 passages, 40 questions, 1 mark each. The passages get harder, so plan your time.",
      bn: "৬০ মিনিট, ৩টি passage, ৪০টি প্রশ্ন, প্রতিটিতে ১ নম্বর। Passage-গুলো ক্রমশ কঠিন হয়, তাই সময় ভাগ করে নিন।",
    },
    minutes: 4,
    points: [
      { en: "Passage 1 is the easiest and passage 3 the hardest.", bn: "Passage 1 সবচেয়ে সহজ, passage 3 সবচেয়ে কঠিন।" },
      {
        en: "A good plan: about 17 minutes for passage 1, 20 for passage 2 and 23 for passage 3.",
        bn: "ভালো পরিকল্পনা: passage 1-এ প্রায় ১৭ মিনিট, passage 2-এ ২০, passage 3-এ ২৩ মিনিট।",
      },
      {
        en: "There is no extra time to copy answers in the Reading test. Write them on the answer sheet (or screen) as you go.",
        bn: "Reading test-এ উত্তর কপি করার আলাদা সময় নেই। কাজ করতে করতেই answer sheet (বা screen)-এ লিখুন।",
      },
      {
        en: "Common question types: headings, multiple choice, TRUE/FALSE/NOT GIVEN, matching information, sentence completion, short answers and summary gaps.",
        bn: "সাধারণ question type: heading, multiple choice, TRUE/FALSE/NOT GIVEN, matching information, sentence completion, short answer আর summary gap।",
      },
      {
        en: "Wrong answers lose nothing, so never leave a gap.",
        bn: "ভুল উত্তরে নম্বর কাটে না, তাই কোনো প্রশ্ন ফাঁকা রাখবেন না।",
      },
    ],
    mistakes: [
      { en: "Spending 30 minutes on passage 1 and rushing passage 3.", bn: "Passage 1-এ ৩০ মিনিট খরচ করে passage 3 তাড়াহুড়ো করা।" },
      { en: "Reading every word of the passage before looking at the questions.", bn: "প্রশ্ন দেখার আগেই passage-এর প্রতিটি word পড়া।" },
    ],
    handouts: ["reading-test-format.pdf"],
  },
  {
    slug: "reading-matching-headings",
    skill: "reading",
    title: { en: "Matching headings", bn: "Matching headings" },
    summary: {
      en: "Choose the heading that sums up the main idea of each paragraph. There are more headings than paragraphs.",
      bn: "প্রতিটি paragraph-এর মূল idea যে heading প্রকাশ করে, সেটি বাছতে হয়। Paragraph-এর চেয়ে heading বেশি থাকে।",
    },
    minutes: 5,
    points: [
      {
        en: "A heading matches the whole paragraph, not one detail in it.",
        bn: "Heading পুরো paragraph-এর সাথে মেলে, paragraph-এর একটি detail-এর সাথে নয়।",
      },
      {
        en: "The main idea is often in the first one or two sentences, but sometimes the last sentence sums it up.",
        bn: "মূল idea সাধারণত প্রথম এক-দুই sentence-এ থাকে, তবে কখনো শেষ sentence-এ সারাংশ থাকে।",
      },
      {
        en: "Beware of headings that share a word with the paragraph but not its meaning.",
        bn: "যে heading-এ paragraph-এর একটি word আছে কিন্তু অর্থ মেলে না, সেটি থেকে সাবধান।",
      },
      {
        en: "Do this question type first: it gives you a map of the passage for the other questions.",
        bn: "এই question type আগে করুন: এতে পুরো passage-এর একটি map পাবেন, যা অন্য প্রশ্নে কাজে আসে।",
      },
    ],
    steps: [
      { en: "Read all the headings and underline their key words.", bn: "সব heading পড়ে key word underline করুন।" },
      { en: "Read a paragraph quickly and say its main idea in your own words.", bn: "একটি paragraph দ্রুত পড়ে নিজের ভাষায় মূল idea বলুন।" },
      { en: "Pick the heading closest to your summary, then cross it out.", bn: "আপনার সারাংশের সবচেয়ে কাছের heading বাছুন, তারপর সেটি কেটে দিন।" },
      { en: "If two headings seem possible, note both and come back later.", bn: "দুটি heading সম্ভব মনে হলে দুটোই লিখে রাখুন, পরে ফিরে আসুন।" },
    ],
    example: {
      title: { en: "Main idea vs detail", bn: "মূল idea বনাম detail" },
      lines: [
        "Paragraph: The first satellite went into orbit in 1957 and a person reached space four years later. Today astronauts live on space stations for months, and robots have visited almost every planet.",
        "Wrong: \"The first satellite\" (only one detail).",
        "Right: \"From the first satellite to the present day\" (the whole paragraph).",
      ],
    },
    mistakes: [
      { en: "Matching by one shared word.", bn: "শুধু একটি মিল থাকা word দেখে match করা।" },
      { en: "Using the example heading again. It is never an answer.", bn: "Example-এর heading আবার ব্যবহার করা। সেটি কখনো উত্তর হয় না।" },
    ],
    questionTypes: ["matching_headings"],
    handouts: ["reading-matching-headings.pdf"],
  },
  {
    slug: "reading-multiple-choice",
    skill: "reading",
    title: { en: "Multiple choice", bn: "Multiple choice (MCQ)" },
    summary: {
      en: "Choose the option that the passage supports. Each option may look right; only one matches what the writer actually says.",
      bn: "Passage যে option সমর্থন করে, সেটি বাছতে হয়। সব option-ই ঠিক মনে হতে পারে; কিন্তু লেখক আসলে যা বলেছেন, মেলে শুধু একটির সাথে।",
    },
    minutes: 5,
    points: [
      { en: "Questions are in passage order.", bn: "প্রশ্নগুলো passage-এর ক্রমে থাকে।" },
      {
        en: "Find the part of the text first, using names, numbers and key words from the question.",
        bn: "প্রশ্নের নাম, number আর key word দিয়ে আগে passage-এর সংশ্লিষ্ট অংশ খুঁজুন।",
      },
      {
        en: "Distractors repeat words from the text but change the meaning (\"some\" becomes \"all\", or the cause becomes the effect).",
        bn: "Distractor-এ passage-এর word থাকে কিন্তু অর্থ বদলে যায় (\"some\" হয়ে যায় \"all\", বা cause হয়ে যায় effect)।",
      },
      {
        en: "An option can be true in real life but not stated in the passage. Only the passage counts.",
        bn: "কোনো option বাস্তবে সত্য হলেও passage-এ না থাকলে তা উত্তর নয়। শুধু passage-ই বিবেচ্য।",
      },
    ],
    steps: [
      { en: "Read the question stem (not the options) and underline key words.", bn: "Option নয়, প্রশ্নের মূল অংশ পড়ে key word underline করুন।" },
      { en: "Locate the matching lines in the passage and read them closely.", bn: "Passage-এ মিল থাকা line খুঁজে মনোযোগ দিয়ে পড়ুন।" },
      { en: "Answer in your head, then compare with each option.", bn: "মনে মনে উত্তর ঠিক করুন, তারপর প্রতিটি option-এর সাথে মিলিয়ে দেখুন।" },
      { en: "Eliminate options that are wrong, too general or not mentioned.", bn: "ভুল, অতি সাধারণ বা অনুল্লিখিত option বাদ দিন।" },
    ],
    mistakes: [
      { en: "Choosing an option because it uses the same words as the passage.", bn: "Passage-এর একই word আছে বলে option বেছে নেওয়া।" },
      { en: "Using your own knowledge instead of the text.", bn: "Passage-এর বদলে নিজের জ্ঞান দিয়ে উত্তর দেওয়া।" },
    ],
    questionTypes: ["mcq_single", "mcq_multiple"],
    handouts: ["reading-multiple-choice.pdf"],
  },
  {
    slug: "reading-true-false-not-given",
    skill: "reading",
    title: { en: "TRUE / FALSE / NOT GIVEN", bn: "TRUE / FALSE / NOT GIVEN" },
    summary: {
      en: "Decide whether each statement agrees with the passage (TRUE), contradicts it (FALSE), or isn't covered (NOT GIVEN). YES / NO / NOT GIVEN works the same way for the writer's opinions.",
      bn: "প্রতিটি statement passage-এর সাথে মেলে (TRUE), বিপরীত (FALSE), নাকি passage-এ নেই (NOT GIVEN), তা ঠিক করতে হয়। লেখকের মতামতের জন্য YES / NO / NOT GIVEN একইভাবে কাজ করে।",
    },
    minutes: 7,
    points: [
      {
        en: "FALSE means the passage says the opposite. NOT GIVEN means the passage doesn't say either way.",
        bn: "FALSE মানে passage উল্টো কথা বলে। NOT GIVEN মানে passage এ বিষয়ে কিছুই বলে না।",
      },
      {
        en: "Watch small words that change meaning: all, some, always, never, only, most, usually.",
        bn: "অর্থ বদলে দেয় এমন ছোট word খেয়াল করুন: all, some, always, never, only, most, usually।",
      },
      {
        en: "\"It is believed\" or \"it is thought\" is not the same as a fact.",
        bn: "\"It is believed\" বা \"it is thought\" আর একটি নিশ্চিত fact এক নয়।",
      },
      {
        en: "Statements follow the passage order, so the answer to question 5 is after the answer to question 4.",
        bn: "Statement-গুলো passage-এর ক্রমে থাকে, তাই প্রশ্ন ৫-এর উত্তর প্রশ্ন ৪-এর উত্তরের পরে পাওয়া যাবে।",
      },
      {
        en: "If you have searched carefully and can't find it, the answer is probably NOT GIVEN.",
        bn: "ভালোভাবে খুঁজেও না পেলে উত্তর সম্ভবত NOT GIVEN।",
      },
    ],
    steps: [
      { en: "Underline the key words and any qualifiers (only, most) in the statement.", bn: "Statement-এর key word আর qualifier (only, most) underline করুন।" },
      { en: "Scan for the matching part of the passage using names, dates and synonyms.", bn: "নাম, তারিখ আর synonym দিয়ে passage-এর মিল থাকা অংশ খুঁজুন।" },
      { en: "Read that sentence and the ones around it carefully.", bn: "সেই sentence আর তার আশেপাশের sentence মনোযোগ দিয়ে পড়ুন।" },
      { en: "Ask: does the text say the same, the opposite, or nothing?", bn: "নিজেকে প্রশ্ন করুন: passage কি একই কথা বলে, উল্টো বলে, নাকি কিছুই বলে না?" },
    ],
    example: {
      title: { en: "Three statements, one passage", bn: "একটি passage, তিনটি statement" },
      lines: [
        "Passage: The blocks were moved by river or on wooden sledges. The sand in front of a sledge was probably made wet to reduce friction. Sledges were pulled by people or sometimes by animals.",
        "\"Sledges were pulled only by animals.\" → FALSE (people pulled them too).",
        "\"Water may have been used to make the sledges move more easily.\" → TRUE.",
        "\"The workers were paid in bread.\" → NOT GIVEN.",
      ],
    },
    mistakes: [
      { en: "Answering FALSE when the information is simply missing.", bn: "তথ্য না থাকলেও FALSE লেখা।" },
      { en: "Writing T/F/NG letters on a paper test where the full words are asked for, or mixing YES with TRUE.", bn: "পূর্ণ word চাওয়া হলে শুধু T/F/NG লেখা, বা YES আর TRUE গুলিয়ে ফেলা।" },
    ],
    questionTypes: ["tfng", "ynng"],
    handouts: ["reading-true-false-not-given.pdf"],
  },
  {
    slug: "reading-matching-information",
    skill: "reading",
    title: { en: "Matching information to paragraphs", bn: "Paragraph-এর সাথে information matching" },
    summary: {
      en: "Find which paragraph contains a piece of information (a reason, an example, a description). Unlike headings, it is a detail, and the questions are not in order.",
      bn: "কোন paragraph-এ নির্দিষ্ট তথ্য (কারণ, উদাহরণ, বর্ণনা) আছে তা খুঁজতে হয়। Heading-এর মতো নয়, এখানে একটি detail খুঁজতে হয়, আর প্রশ্নগুলো ক্রমানুসারে থাকে না।",
    },
    minutes: 5,
    points: [
      {
        en: "Questions are NOT in passage order, so do them after the in-order question types.",
        bn: "প্রশ্নগুলো passage-এর ক্রমে থাকে না, তাই ক্রমানুসারী question type-গুলোর পরে এটা করুন।",
      },
      {
        en: "A paragraph letter can be used more than once if the instructions say \"You may use any letter more than once\".",
        bn: "Instruction-এ \"You may use any letter more than once\" থাকলে একই paragraph letter একাধিকবার ব্যবহার করা যায়।",
      },
      {
        en: "Notice what kind of information is asked: \"a comparison\", \"a reference to\", \"an explanation of\".",
        bn: "কী ধরনের তথ্য চাওয়া হচ্ছে খেয়াল করুন: \"a comparison\", \"a reference to\", \"an explanation of\"।",
      },
    ],
    steps: [
      { en: "Underline key words and the type of information in each question.", bn: "প্রতিটি প্রশ্নের key word আর তথ্যের ধরন underline করুন।" },
      { en: "Start with questions that have easy-to-find names or numbers.", bn: "যেসব প্রশ্নে নাম বা number সহজে খোঁজা যায়, সেগুলো দিয়ে শুরু করুন।" },
      { en: "Read paragraph by paragraph and check it against all remaining questions.", bn: "Paragraph ধরে ধরে পড়ুন আর বাকি সব প্রশ্নের সাথে মিলিয়ে দেখুন।" },
    ],
    mistakes: [
      { en: "Choosing the paragraph that is generally about the topic instead of the one with the exact detail.", bn: "নির্দিষ্ট detail-ওয়ালা paragraph না বেছে বিষয়ের সাধারণ paragraph বেছে নেওয়া।" },
      { en: "Spending too long on one question.", bn: "একটি প্রশ্নে অতিরিক্ত সময় দেওয়া।" },
    ],
    questionTypes: ["matching_information", "matching_features", "matching_sentence_endings"],
    handouts: ["reading-matching-information.pdf"],
  },
  {
    slug: "reading-sentence-completion",
    skill: "reading",
    title: { en: "Sentence completion", bn: "Sentence completion" },
    summary: {
      en: "Complete each sentence with words taken from the passage, within the word limit.",
      bn: "Passage থেকে word নিয়ে, word limit মেনে, প্রতিটি sentence সম্পূর্ণ করতে হয়।",
    },
    minutes: 4,
    points: [
      { en: "Copy words exactly as they appear in the passage, with correct spelling.", bn: "Passage-এ যেভাবে আছে ঠিক সেভাবে, সঠিক বানানে word কপি করুন।" },
      { en: "The completed sentence must be grammatical and mean the same as the passage.", bn: "সম্পূর্ণ sentence-টি grammar অনুযায়ী ঠিক হতে হবে এবং passage-এর অর্থের সাথে মিলতে হবে।" },
      { en: "Questions are usually in passage order.", bn: "প্রশ্নগুলো সাধারণত passage-এর ক্রমে থাকে।" },
    ],
    steps: [
      { en: "Predict the type of word (noun, adjective, number).", bn: "কোন ধরনের word লাগবে (noun, adjective, number) আন্দাজ করুন।" },
      { en: "Scan for synonyms of the sentence's key words.", bn: "Sentence-এর key word-এর synonym খুঁজুন।" },
      { en: "Copy the words and re-read the full sentence.", bn: "Word কপি করে পুরো sentence আবার পড়ুন।" },
    ],
    mistakes: [
      { en: "Changing the word form (writing \"develop\" when the passage says \"development\").", bn: "Word-এর form বদলানো (passage-এ \"development\" থাকলেও \"develop\" লেখা)।" },
      { en: "Going over the word limit.", bn: "Word limit পার হয়ে যাওয়া।" },
    ],
    questionTypes: ["sentence_completion"],
    handouts: ["reading-sentence-completion.pdf"],
  },
  {
    slug: "reading-short-answer",
    skill: "reading",
    title: { en: "Short-answer questions", bn: "Short-answer প্রশ্ন" },
    summary: {
      en: "Answer Wh- questions (what, when, where, who, how many) with a few words from the passage.",
      bn: "Passage-এর কয়েকটি word দিয়ে Wh- প্রশ্নের (what, when, where, who, how many) উত্তর দিতে হয়।",
    },
    minutes: 4,
    points: [
      { en: "The question word tells you the answer type: \"when\" needs a time, \"how many\" a number.", bn: "প্রশ্নের word-ই উত্তরের ধরন বলে দেয়: \"when\"-এ সময়, \"how many\"-তে number।" },
      { en: "You don't need a full sentence, just the words that answer the question.", bn: "পূর্ণ sentence লাগবে না, শুধু উত্তরের word-গুলো লিখুন।" },
      { en: "Questions are in passage order.", bn: "প্রশ্নগুলো passage-এর ক্রমে থাকে।" },
    ],
    mistakes: [
      { en: "Adding extra words that break the limit.", bn: "বাড়তি word যোগ করে limit ভেঙে ফেলা।" },
      { en: "Answering with a word from the question itself.", bn: "প্রশ্নের মধ্যেই থাকা word দিয়ে উত্তর দেওয়া।" },
    ],
    questionTypes: ["short_answer"],
    handouts: ["reading-short-answer.pdf"],
  },
  {
    slug: "reading-summary-completion",
    skill: "reading",
    title: { en: "Summary, note and table completion", bn: "Summary, note ও table completion" },
    summary: {
      en: "Fill the gaps in a summary of part of the passage, either with words from the text or from a box of options.",
      bn: "Passage-এর একটি অংশের summary-র gap পূরণ করতে হয়, passage থেকে word নিয়ে অথবা একটি option box থেকে।",
    },
    minutes: 5,
    points: [
      { en: "The summary usually covers one section of the passage. Find where it starts.", bn: "Summary সাধারণত passage-এর একটি অংশ নিয়ে। সেই অংশ কোথা থেকে শুরু, খুঁজে বের করুন।" },
      { en: "With an option box, the box words are often synonyms of the text, not the same words.", bn: "Option box থাকলে, box-এর word-গুলো প্রায়ই passage-এর synonym হয়, একই word নয়।" },
      { en: "Use grammar to narrow the choices: a gap after \"the\" needs a noun.", bn: "Grammar দিয়ে বিকল্প কমান: \"the\"-এর পরের gap-এ noun লাগবে।" },
    ],
    steps: [
      { en: "Read the summary title and the whole summary first.", bn: "আগে summary-র title আর পুরো summary পড়ুন।" },
      { en: "Predict each gap's word type.", bn: "প্রতিটি gap-এর word-এর ধরন আন্দাজ করুন।" },
      { en: "Locate the matching section and fill the gaps in order.", bn: "মিল থাকা অংশ খুঁজে ক্রমানুসারে gap পূরণ করুন।" },
    ],
    mistakes: [
      { en: "Choosing a box word that fits the grammar but not the meaning.", bn: "Grammar-এ মেলে কিন্তু অর্থে মেলে না এমন box word বেছে নেওয়া।" },
      { en: "Writing words from the passage when the instructions say to choose from the box.", bn: "Box থেকে বাছতে বলা হলেও passage থেকে word লেখা।" },
    ],
    questionTypes: ["summary_completion", "note_completion", "table_completion", "flow_chart_completion", "diagram_labelling"],
    handouts: ["reading-summary-completion.pdf"],
  },
];
