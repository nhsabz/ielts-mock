import type { Lesson } from "../types";

export const writingLessons: Lesson[] = [
  {
    slug: "writing-test-format",
    skill: "writing",
    title: { en: "The Writing test and how it is marked", bn: "Writing test ও marking পদ্ধতি" },
    summary: {
      en: "60 minutes, two tasks. Task 2 is worth twice as much as Task 1, so give it about 40 minutes.",
      bn: "৬০ মিনিট, দুটি task। Task 2-এর গুরুত্ব Task 1-এর দ্বিগুণ, তাই এতে প্রায় ৪০ মিনিট দিন।",
    },
    minutes: 4,
    points: [
      { en: "Task 1: at least 150 words in about 20 minutes. Task 2: at least 250 words in about 40 minutes.", bn: "Task 1: প্রায় ২০ মিনিটে কমপক্ষে ১৫০ word। Task 2: প্রায় ৪০ মিনিটে কমপক্ষে ২৫০ word।" },
      {
        en: "Four criteria, each 25%: Task Achievement/Response, Coherence & Cohesion, Lexical Resource (vocabulary) and Grammatical Range & Accuracy.",
        bn: "চারটি criterion, প্রতিটি ২৫%: Task Achievement/Response, Coherence & Cohesion, Lexical Resource (vocabulary) আর Grammatical Range & Accuracy।",
      },
      { en: "Writing under the word count loses marks for the task criterion.", bn: "Word count-এর কম লিখলে task criterion-এ নম্বর কাটে।" },
      { en: "Leave 3 to 5 minutes to check spelling, articles and verb tenses.", bn: "Spelling, article আর verb tense check করতে ৩-৫ মিনিট রাখুন।" },
    ],
    mistakes: [
      { en: "Starting with Task 1 and running out of time for Task 2.", bn: "Task 1 দিয়ে শুরু করে Task 2-এর জন্য সময় না পাওয়া।" },
      { en: "Memorised introductions. Examiners notice and don't count them.", bn: "মুখস্থ introduction লেখা। Examiner বুঝে ফেলেন আর সেটি গণনা করেন না।" },
    ],
    handouts: ["writing-test-format.pdf"],
  },
  {
    slug: "writing-task-1-structure",
    skill: "writing",
    title: { en: "Task 1: the four-paragraph plan", bn: "Task 1: চার paragraph-এর পরিকল্পনা" },
    summary: {
      en: "A clear Task 1 report has an introduction, an overview, and two body paragraphs with the key numbers.",
      bn: "একটি পরিষ্কার Task 1 report-এ থাকে introduction, overview, আর মূল number-সহ দুটি body paragraph।",
    },
    minutes: 5,
    points: [
      { en: "Introduction: paraphrase the question in one sentence. Don't copy it.", bn: "Introduction: প্রশ্নটি এক sentence-এ নিজের ভাষায় লিখুন। কপি করবেন না।" },
      {
        en: "Overview: two or three main trends or differences, with no numbers. Without an overview, Task Achievement is capped around band 5.",
        bn: "Overview: দুই-তিনটি প্রধান trend বা পার্থক্য, কোনো number ছাড়া। Overview না থাকলে Task Achievement সাধারণত band 5-এর আশেপাশে আটকে যায়।",
      },
      { en: "Body paragraphs: group similar data and support it with numbers. Compare, don't list.", bn: "Body paragraph: একই ধরনের data একসাথে রাখুন আর number দিয়ে সমর্থন করুন। তালিকা নয়, তুলনা করুন।" },
      { en: "No opinions and no reasons that are not in the chart.", bn: "কোনো মতামত বা chart-এ নেই এমন কারণ লিখবেন না।" },
    ],
    example: {
      title: { en: "Introduction and overview", bn: "Introduction ও overview" },
      lines: [
        "Question: The chart shows the percentage of homes with internet access in three countries in 2005, 2015 and 2025.",
        "Introduction: The bar chart compares the proportion of households that were online in three countries over a twenty-year period.",
        "Overview: Overall, internet access rose in all three countries, with Country A having the highest rate throughout, while Country B grew the fastest.",
      ],
    },
    mistakes: [
      { en: "Describing every number one by one.", bn: "প্রতিটি number একে একে বর্ণনা করা।" },
      { en: "Putting the overview at the very end as a \"conclusion\" with new opinions.", bn: "শেষে নতুন মতামতসহ \"conclusion\" হিসেবে overview লেখা।" },
    ],
    handouts: ["writing-task-1-structure.pdf"],
  },
  {
    slug: "writing-task-1-graphs",
    skill: "writing",
    title: { en: "Task 1: charts, graphs and tables", bn: "Task 1: chart, graph ও table" },
    summary: {
      en: "Describe trends over time and compare categories with accurate language for change and size.",
      bn: "সময়ের সাথে trend বর্ণনা করুন এবং পরিবর্তন ও পরিমাণের সঠিক ভাষা দিয়ে category তুলনা করুন।",
    },
    minutes: 6,
    points: [
      { en: "Check the time: past years need the past tense; future projections need \"is expected to\" or \"will\".", bn: "সময় দেখুন: অতীতের বছরের জন্য past tense; ভবিষ্যতের অনুমানের জন্য \"is expected to\" বা \"will\"।" },
      { en: "Check the units: percentages, millions, tonnes. Never write \"40\" when the chart means \"40%\".", bn: "একক দেখুন: percentage, million, tonne। Chart-এ \"40%\" থাকলে শুধু \"40\" লিখবেন না।" },
      { en: "Mention the highest, the lowest, the biggest change and any exception.", bn: "সর্বোচ্চ, সর্বনিম্ন, সবচেয়ে বড় পরিবর্তন আর কোনো ব্যতিক্রম থাকলে উল্লেখ করুন।" },
      { en: "Vary your sentences: \"Sales rose sharply\" and \"There was a sharp rise in sales\".", bn: "Sentence-এ বৈচিত্র্য আনুন: \"Sales rose sharply\" এবং \"There was a sharp rise in sales\"।" },
    ],
    phrases: [
      { phrase: "rose / increased / climbed", meaning: { en: "went up", bn: "বেড়েছে" } },
      { phrase: "fell / declined / dropped", meaning: { en: "went down", bn: "কমেছে" } },
      { phrase: "fluctuated", meaning: { en: "went up and down", bn: "ওঠানামা করেছে" } },
      { phrase: "remained stable / levelled off", meaning: { en: "stayed about the same", bn: "প্রায় একই ছিল" } },
      { phrase: "peaked at", meaning: { en: "reached its highest point at", bn: "সর্বোচ্চ বিন্দুতে পৌঁছেছে" } },
      { phrase: "slightly / gradually / sharply / dramatically", meaning: { en: "how big or fast the change was", bn: "পরিবর্তন কত বড় বা দ্রুত ছিল" } },
      { phrase: "a quarter / a third / just over half", meaning: { en: "fractions for percentages", bn: "percentage বোঝাতে ভগ্নাংশ" } },
    ],
    mistakes: [
      { en: "\"The number of people increased to 40%\": number and percentage are mixed up.", bn: "\"The number of people increased to 40%\": number আর percentage গুলিয়ে ফেলা।" },
      { en: "Using \"increase\" for every change.", bn: "সব পরিবর্তনের জন্য শুধু \"increase\" ব্যবহার করা।" },
    ],
    handouts: ["writing-task-1-graphs.pdf"],
  },
  {
    slug: "writing-task-1-maps",
    skill: "writing",
    title: { en: "Task 1: maps", bn: "Task 1: map" },
    summary: {
      en: "Compare a place at two times (or two plans for one place): what was added, removed, moved or changed.",
      bn: "একটি জায়গাকে দুই সময়ে (বা একটি জায়গার দুটি পরিকল্পনা) তুলনা করুন: কী যোগ হয়েছে, সরানো হয়েছে, স্থান বদলেছে বা পরিবর্তিত হয়েছে।",
    },
    minutes: 5,
    points: [
      { en: "Overview: the biggest change in one sentence (e.g. \"the village became a tourist resort\").", bn: "Overview: এক sentence-এ সবচেয়ে বড় পরিবর্তন (যেমন \"the village became a tourist resort\")।" },
      { en: "Use the passive: \"The forest was cleared\", \"A car park has been built\".", bn: "Passive voice ব্যবহার করুন: \"The forest was cleared\", \"A car park has been built\"।" },
      { en: "Give locations with compass points and prepositions: \"to the north of\", \"next to\", \"opposite\".", bn: "দিক আর preposition দিয়ে অবস্থান বলুন: \"to the north of\", \"next to\", \"opposite\"।" },
      { en: "Organise by area (north/south) or by time (before/after).", bn: "এলাকা (north/south) বা সময় (before/after) অনুযায়ী সাজান।" },
    ],
    phrases: [
      { phrase: "was replaced by", meaning: { en: "something new took its place", bn: "এর জায়গায় নতুন কিছু এসেছে" } },
      { phrase: "was demolished / was cleared", meaning: { en: "was knocked down / removed", bn: "ভেঙে ফেলা হয়েছে / সরানো হয়েছে" } },
      { phrase: "was extended / was converted into", meaning: { en: "was made bigger / changed into", bn: "বড় করা হয়েছে / রূপান্তরিত হয়েছে" } },
      { phrase: "remained unchanged", meaning: { en: "stayed the same", bn: "অপরিবর্তিত ছিল" } },
    ],
    mistakes: [
      { en: "Describing each map separately without comparing them.", bn: "দুটি map আলাদাভাবে বর্ণনা করা, তুলনা না করা।" },
      { en: "Mixing tenses: use past for a past map, present perfect for changes up to now.", bn: "Tense গুলিয়ে ফেলা: অতীতের map-এর জন্য past, এখন পর্যন্ত পরিবর্তনের জন্য present perfect।" },
    ],
    handouts: ["writing-task-1-maps.pdf"],
  },
  {
    slug: "writing-task-1-processes",
    skill: "writing",
    title: { en: "Task 1: processes and diagrams", bn: "Task 1: process ও diagram" },
    summary: {
      en: "Explain each stage of a natural cycle or a man-made process, in order, using sequencing words and the passive.",
      bn: "একটি প্রাকৃতিক চক্র বা মানুষের তৈরি process-এর প্রতিটি ধাপ ক্রমানুসারে ব্যাখ্যা করুন, sequencing word আর passive voice দিয়ে।",
    },
    minutes: 5,
    points: [
      { en: "Overview: how many stages, where it starts and ends, and whether it is a cycle.", bn: "Overview: কয়টি ধাপ, কোথায় শুরু ও শেষ, আর এটি চক্র কি না।" },
      { en: "Man-made processes usually need the passive: \"The clay is dug up\", \"The bricks are dried\".", bn: "মানুষের তৈরি process-এ সাধারণত passive লাগে: \"The clay is dug up\", \"The bricks are dried\"।" },
      { en: "Use every label in the diagram. Turn nouns into verbs where you can (\"collection\" → \"is collected\").", bn: "Diagram-এর প্রতিটি label ব্যবহার করুন। পারলে noun-কে verb বানান (\"collection\" → \"is collected\")।" },
      { en: "Present simple tense is usual for processes.", bn: "Process-এর জন্য সাধারণত present simple tense।" },
    ],
    phrases: [
      { phrase: "First / To begin with", meaning: { en: "the first stage", bn: "প্রথম ধাপ" } },
      { phrase: "Next / After that / Subsequently", meaning: { en: "the following stage", bn: "পরের ধাপ" } },
      { phrase: "Once … has been …", meaning: { en: "after one stage is finished", bn: "একটি ধাপ শেষ হওয়ার পর" } },
      { phrase: "Finally / In the final stage", meaning: { en: "the last stage", bn: "শেষ ধাপ" } },
    ],
    mistakes: [
      { en: "Skipping small stages or labels.", bn: "ছোট ধাপ বা label বাদ দেওয়া।" },
      { en: "Adding reasons or opinions that the diagram doesn't show.", bn: "Diagram-এ নেই এমন কারণ বা মতামত যোগ করা।" },
    ],
    handouts: ["writing-task-1-processes.pdf"],
  },
  {
    slug: "writing-task-2-structure",
    skill: "writing",
    title: { en: "Task 2: essay structure and linking words", bn: "Task 2: essay-র গঠন ও linking word" },
    summary: {
      en: "A four-paragraph essay (introduction, two body paragraphs, conclusion) with clear topic sentences is the safest route to a good band.",
      bn: "স্পষ্ট topic sentence-সহ চার paragraph-এর essay (introduction, দুটি body paragraph, conclusion) ভালো band পাওয়ার সবচেয়ে নিরাপদ পথ।",
    },
    minutes: 7,
    points: [
      { en: "First decide the essay type and answer every part of the question.", bn: "প্রথমে essay-র ধরন ঠিক করুন এবং প্রশ্নের প্রতিটি অংশের উত্তর দিন।" },
      { en: "Introduction: paraphrase the topic and give your position (the thesis).", bn: "Introduction: topic নিজের ভাষায় লিখুন এবং আপনার অবস্থান (thesis) জানান।" },
      { en: "Each body paragraph: one main idea → explanation → example.", bn: "প্রতিটি body paragraph: একটি main idea → ব্যাখ্যা → উদাহরণ।" },
      { en: "Conclusion: restate your position. Add no new ideas.", bn: "Conclusion: আপনার অবস্থান আবার বলুন। নতুন idea যোগ করবেন না।" },
      { en: "Mix simple, compound and complex sentences.", bn: "Simple, compound আর complex sentence মিলিয়ে লিখুন।" },
      { en: "Paraphrase with synonyms: decrease → reduce, decline, drop.", bn: "Synonym দিয়ে paraphrase করুন: decrease → reduce, decline, drop।" },
    ],
    phrases: [
      { phrase: "Furthermore / In addition / Moreover", meaning: { en: "adding an idea", bn: "নতুন idea যোগ করা" } },
      { phrase: "However / On the other hand / In contrast", meaning: { en: "showing contrast", bn: "বৈপরীত্য দেখানো" } },
      { phrase: "For example / For instance / Notably", meaning: { en: "giving an example", bn: "উদাহরণ দেওয়া" } },
      { phrase: "As a result / Consequently / Therefore", meaning: { en: "showing a result", bn: "ফলাফল দেখানো" } },
      { phrase: "Similarly / Likewise", meaning: { en: "showing similarity", bn: "মিল দেখানো" } },
      { phrase: "In conclusion / To sum up / Overall", meaning: { en: "concluding", bn: "উপসংহার টানা" } },
    ],
    mistakes: [
      { en: "Starting every sentence with a linking word. Use them where they add meaning.", bn: "প্রতিটি sentence linking word দিয়ে শুরু করা। যেখানে অর্থ যোগ করে, শুধু সেখানে ব্যবহার করুন।" },
      { en: "Body paragraphs with three ideas and no development.", bn: "Body paragraph-এ তিনটি idea, কিন্তু কোনোটির বিস্তার নেই।" },
    ],
    handouts: ["writing-task-2-structure.pdf"],
  },
  {
    slug: "writing-agree-disagree",
    skill: "writing",
    title: { en: "Agree or disagree essays", bn: "Agree/Disagree essay" },
    summary: {
      en: "\"To what extent do you agree or disagree?\" You must give a clear opinion and keep it the same from the introduction to the conclusion.",
      bn: "\"To what extent do you agree or disagree?\" স্পষ্ট মতামত দিতে হবে, এবং introduction থেকে conclusion পর্যন্ত একই রাখতে হবে।",
    },
    minutes: 5,
    points: [
      { en: "Choose fully agree, fully disagree, or partly agree, and say so in the introduction.", bn: "Fully agree, fully disagree, নাকি partly agree, ঠিক করে introduction-এই বলুন।" },
      { en: "Each body paragraph gives one reason for your view, with an example.", bn: "প্রতিটি body paragraph-এ আপনার মতের একটি কারণ, উদাহরণসহ।" },
      { en: "A partly-agree essay: one paragraph for each side, and say which matters more.", bn: "Partly agree essay: প্রতিটি দিকের জন্য একটি paragraph, আর কোনটি বেশি গুরুত্বপূর্ণ তা বলুন।" },
    ],
    example: {
      title: { en: "A clear thesis", bn: "একটি স্পষ্ট thesis" },
      lines: [
        "Question: Sugary products should be made more expensive to reduce consumption. Do you agree or disagree?",
        "Thesis: I largely agree, because higher prices change buying habits quickly, although education is also needed for lasting change.",
      ],
    },
    mistakes: [
      { en: "Discussing both sides equally and never giving an opinion.", bn: "দুই দিক সমানভাবে আলোচনা করা কিন্তু কোনো মতামত না দেওয়া।" },
      { en: "Changing your opinion in the conclusion.", bn: "Conclusion-এ মতামত বদলে ফেলা।" },
    ],
    handouts: ["writing-agree-disagree.pdf"],
  },
  {
    slug: "writing-advantages-disadvantages",
    skill: "writing",
    title: { en: "Advantages and disadvantages essays", bn: "Advantage/Disadvantage essay" },
    summary: {
      en: "Discuss the benefits and drawbacks of something. Read carefully: some questions also ask whether the advantages outweigh the disadvantages.",
      bn: "কোনো কিছুর সুবিধা ও অসুবিধা আলোচনা করুন। মনোযোগ দিয়ে পড়ুন: কিছু প্রশ্নে সুবিধা অসুবিধার চেয়ে বেশি কি না, তাও জানতে চাওয়া হয়।",
    },
    minutes: 5,
    points: [
      { en: "Body 1: advantages. Body 2: disadvantages. Develop two points in each.", bn: "Body 1: সুবিধা। Body 2: অসুবিধা। প্রতিটিতে দুটি point বিস্তারিত লিখুন।" },
      { en: "If asked \"Do the advantages outweigh the disadvantages?\", give your judgement in the introduction and conclusion.", bn: "\"Do the advantages outweigh the disadvantages?\" জিজ্ঞাসা করলে introduction আর conclusion-এ আপনার সিদ্ধান্ত দিন।" },
      { en: "Use real, specific examples (a city, a technology, a group of people).", bn: "বাস্তব ও নির্দিষ্ট উদাহরণ দিন (একটি শহর, একটি প্রযুক্তি, একদল মানুষ)।" },
    ],
    mistakes: [
      { en: "Writing only about advantages because you agree with the idea.", bn: "আপনি একমত বলে শুধু সুবিধা নিয়ে লেখা।" },
      { en: "Listing many points with no explanation.", bn: "ব্যাখ্যা ছাড়া অনেক point তালিকা করা।" },
    ],
    handouts: ["writing-advantages-disadvantages.pdf"],
  },
  {
    slug: "writing-causes-solutions",
    skill: "writing",
    title: { en: "Causes and solutions essays", bn: "Cause/Solution essay" },
    summary: {
      en: "Explain why a problem happens and how it could be solved. Match each solution to a cause you gave.",
      bn: "কোনো সমস্যা কেন হয় এবং কীভাবে সমাধান করা যায় তা ব্যাখ্যা করুন। প্রতিটি সমাধান যেন আপনার বলা কোনো কারণের সাথে মেলে।",
    },
    minutes: 5,
    points: [
      { en: "Body 1: two causes, explained. Body 2: two solutions that answer those causes.", bn: "Body 1: দুটি কারণ, ব্যাখ্যাসহ। Body 2: সেই কারণগুলোর জবাবে দুটি সমাধান।" },
      { en: "Say who should act: the government, schools, companies or individuals.", bn: "কে পদক্ষেপ নেবে বলুন: সরকার, স্কুল, কোম্পানি নাকি ব্যক্তি।" },
      { en: "Some questions ask about effects instead of causes. Answer exactly what is asked.", bn: "কিছু প্রশ্নে কারণের বদলে প্রভাব (effect) জানতে চায়। ঠিক যা চাওয়া হয়েছে, তার উত্তর দিন।" },
    ],
    phrases: [
      { phrase: "This is largely due to…", meaning: { en: "introducing a cause", bn: "কারণ বলা" } },
      { phrase: "One effective measure would be to…", meaning: { en: "introducing a solution", bn: "সমাধান বলা" } },
      { phrase: "This would help to…", meaning: { en: "showing the result of a solution", bn: "সমাধানের ফল দেখানো" } },
    ],
    mistakes: [
      { en: "Vague solutions like \"people should be aware\" with no detail.", bn: "বিস্তারিত ছাড়া \"people should be aware\"-এর মতো অস্পষ্ট সমাধান।" },
      { en: "Solutions that don't connect to the causes.", bn: "কারণের সাথে সম্পর্কহীন সমাধান।" },
    ],
    handouts: ["writing-causes-solutions.pdf"],
  },
  {
    slug: "writing-discussion",
    skill: "writing",
    title: { en: "Discussion essays (discuss both views)", bn: "Discussion essay (দুই মত আলোচনা)" },
    summary: {
      en: "\"Discuss both views and give your own opinion.\" Explain each view fairly, then make your own opinion clear.",
      bn: "\"Discuss both views and give your own opinion.\" প্রতিটি মত নিরপেক্ষভাবে ব্যাখ্যা করুন, তারপর নিজের মত স্পষ্ট করুন।",
    },
    minutes: 5,
    points: [
      { en: "Body 1: the first view and why people hold it. Body 2: the second view.", bn: "Body 1: প্রথম মত এবং মানুষ কেন তা মনে করে। Body 2: দ্বিতীয় মত।" },
      { en: "Your opinion goes in the introduction and the conclusion (and can be in the body paragraph you agree with).", bn: "আপনার মত introduction আর conclusion-এ থাকবে (যে body paragraph-এর সাথে একমত, সেখানেও থাকতে পারে)।" },
      { en: "Use phrases that separate others' views from yours: \"Some argue that…\", \"I believe that…\".", bn: "অন্যের মত আর নিজের মত আলাদা করতে phrase ব্যবহার করুন: \"Some argue that…\", \"I believe that…\"।" },
    ],
    mistakes: [
      { en: "Forgetting to give your own opinion.", bn: "নিজের মত দিতে ভুলে যাওয়া।" },
      { en: "Writing one long paragraph for one view and one line for the other.", bn: "এক মতের জন্য দীর্ঘ paragraph, অন্যটির জন্য এক লাইন লেখা।" },
    ],
    handouts: ["writing-discussion.pdf"],
  },
  {
    slug: "writing-direct-questions",
    skill: "writing",
    title: { en: "Direct question (two-part) essays", bn: "Direct question (দুই অংশের) essay" },
    summary: {
      en: "The task asks two questions, such as \"Why is this happening? Is it positive or negative?\". Answer each one in its own body paragraph.",
      bn: "Task-এ দুটি প্রশ্ন থাকে, যেমন \"Why is this happening? Is it positive or negative?\"। প্রতিটির উত্তর আলাদা body paragraph-এ দিন।",
    },
    minutes: 5,
    points: [
      { en: "Underline both questions. Your introduction answers both briefly.", bn: "দুটি প্রশ্নই underline করুন। Introduction-এ দুটোরই সংক্ষিপ্ত উত্তর দিন।" },
      { en: "Body 1 answers question 1; Body 2 answers question 2.", bn: "Body 1 প্রশ্ন ১-এর উত্তর; Body 2 প্রশ্ন ২-এর উত্তর।" },
      { en: "Give a direct answer first, then the explanation and example.", bn: "প্রথমে সরাসরি উত্তর, তারপর ব্যাখ্যা ও উদাহরণ।" },
    ],
    mistakes: [
      { en: "Answering one question in detail and ignoring the other.", bn: "একটি প্রশ্নের বিস্তারিত উত্তর দিয়ে অন্যটি উপেক্ষা করা।" },
      { en: "Treating it as an agree/disagree essay.", bn: "একে agree/disagree essay হিসেবে লেখা।" },
    ],
    handouts: ["writing-direct-questions.pdf"],
  },
];
