import type { Lesson } from "../types";

export const speakingLessons: Lesson[] = [
  {
    slug: "speaking-first-minute",
    skill: "speaking",
    title: { en: "Greeting the examiner and introducing yourself", bn: "Examiner-কে অভিবাদন ও নিজের পরিচয়" },
    summary: {
      en: "The first minute isn't scored, but a calm, polite start sets the tone. Keep it short, simple and friendly.",
      bn: "প্রথম মিনিটে নম্বর দেওয়া হয় না, কিন্তু শান্ত ও ভদ্র শুরু পুরো test-এর সুর ঠিক করে দেয়। ছোট, সহজ আর বন্ধুত্বপূর্ণ রাখুন।",
    },
    minutes: 4,
    points: [
      { en: "Greet with the time of day: \"Good afternoon.\"", bn: "দিনের সময় অনুযায়ী অভিবাদন: \"Good afternoon.\"" },
      { en: "Use contractions (I'm, I've, it's). They sound natural.", bn: "Contraction ব্যবহার করুন (I'm, I've, it's)। এতে কথা স্বাভাবিক শোনায়।" },
      { en: "Answer in full sentences, then add one detail: \"I'm from Chattogram, a port city in the south-east of Bangladesh.\"", bn: "পূর্ণ sentence-এ উত্তর দিয়ে একটি detail যোগ করুন: \"I'm from Chattogram, a port city in the south-east of Bangladesh.\"" },
      { en: "When asked for your ID: \"Sure, here you are.\"", bn: "ID চাইলে: \"Sure, here you are.\"" },
    ],
    phrases: [
      { phrase: "Good morning. / Good afternoon.", meaning: { en: "a polite greeting", bn: "ভদ্র অভিবাদন" } },
      { phrase: "My full name is … but you can call me …", meaning: { en: "giving your name", bn: "নাম বলা" } },
      { phrase: "Sorry, could you repeat the question, please?", meaning: { en: "asking politely to hear it again", bn: "ভদ্রভাবে প্রশ্ন আবার শুনতে চাওয়া" } },
    ],
    mistakes: [
      { en: "One-word answers (\"Dhaka.\").", bn: "এক word-এ উত্তর (\"Dhaka.\")।" },
      { en: "A memorised self-introduction speech. Answer only what is asked.", bn: "মুখস্থ করা পরিচয়ের বক্তৃতা। যা জিজ্ঞাসা করা হয়েছে, শুধু তার উত্তর দিন।" },
    ],
    handouts: ["speaking-greeting-the-examiner.pdf", "speaking-introducing-yourself.pdf"],
  },
  {
    slug: "speaking-practise-at-home",
    skill: "speaking",
    title: { en: "Practising Speaking at home", bn: "বাসায় Speaking practice" },
    summary: {
      en: "Record yourself, listen back, and check yourself against the four speaking criteria. Then record again.",
      bn: "নিজের কথা record করুন, শুনুন, আর চারটি speaking criterion অনুযায়ী নিজেকে যাচাই করুন। তারপর আবার record করুন।",
    },
    minutes: 4,
    points: [
      { en: "Fluency: do you keep going without long pauses or \"umm\"?", bn: "Fluency: দীর্ঘ বিরতি বা \"umm\" ছাড়া কথা চালিয়ে যেতে পারছেন?" },
      { en: "Vocabulary: do you paraphrase instead of repeating the same words?", bn: "Vocabulary: একই word বারবার না বলে paraphrase করছেন?" },
      { en: "Grammar: do you use different tenses and some complex sentences correctly?", bn: "Grammar: বিভিন্ন tense আর কিছু complex sentence সঠিকভাবে ব্যবহার করছেন?" },
      { en: "Pronunciation: are words clear, and does your voice rise and fall naturally (intonation)?", bn: "Pronunciation: word স্পষ্ট কি, আর কণ্ঠস্বর স্বাভাবিকভাবে ওঠানামা করছে (intonation)?" },
      { en: "Build ideas and vocabulary for common topics, one topic a day.", bn: "Common topic-এর জন্য idea আর vocabulary তৈরি করুন, দিনে একটি topic।" },
    ],
    steps: [
      { en: "Pick a Part 1 topic or a Part 2 cue card.", bn: "একটি Part 1 topic বা Part 2 cue card বাছুন।" },
      { en: "Speak for the real time (Part 2: 1 minute to prepare, 2 minutes to talk) and record it.", bn: "আসল সময় ধরে কথা বলুন (Part 2: ১ মিনিট প্রস্তুতি, ২ মিনিট বলা) এবং record করুন।" },
      { en: "Listen and note one thing to fix.", bn: "শুনে ঠিক করার মতো একটি বিষয় লিখে রাখুন।" },
      { en: "Record the same answer again and compare.", bn: "একই উত্তর আবার record করে তুলনা করুন।" },
    ],
    mistakes: [
      { en: "Only reading about Speaking instead of speaking out loud.", bn: "জোরে কথা না বলে শুধু Speaking নিয়ে পড়া।" },
      { en: "Trying to fix everything at once.", bn: "সব কিছু একসাথে ঠিক করার চেষ্টা।" },
    ],
    handouts: ["speaking-practise-at-home.pdf"],
  },
  {
    slug: "speaking-part-1-topics",
    skill: "speaking",
    title: { en: "Part 1: everyday topics", bn: "Part 1: দৈনন্দিন topic" },
    summary: {
      en: "4 to 5 minutes of short questions about you: work or study, home, hometown, then topics like hobbies, food or weather.",
      bn: "৪-৫ মিনিট আপনাকে নিয়ে ছোট প্রশ্ন: কাজ বা পড়াশোনা, বাসা, নিজের শহর, তারপর hobby, খাবার বা আবহাওয়ার মতো topic।",
    },
    minutes: 5,
    points: [
      { en: "The first questions are almost always about work/study, your home or your hometown. Prepare these.", bn: "প্রথম প্রশ্নগুলো প্রায় সবসময় কাজ/পড়াশোনা, বাসা বা নিজের শহর নিয়ে। এগুলো প্রস্তুত রাখুন।" },
      { en: "Aim for 2 or 3 sentences per answer: answer, reason, example.", bn: "প্রতি উত্তরে ২-৩টি sentence: উত্তর, কারণ, উদাহরণ।" },
      { en: "Common topics: family, friends, hobbies, food, shopping, transport, weather, music, the internet, daily routine, childhood.", bn: "সাধারণ topic: family, friends, hobbies, food, shopping, transport, weather, music, internet, daily routine, childhood।" },
      { en: "For \"What's your favourite…?\" name it, say why, and add a personal memory.", bn: "\"What's your favourite…?\" প্রশ্নে নাম বলুন, কেন বলুন, আর একটি ব্যক্তিগত স্মৃতি যোগ করুন।" },
    ],
    example: {
      title: { en: "Answer, reason, example", bn: "উত্তর, কারণ, উদাহরণ" },
      lines: [
        "Q: What do you do in your free time?",
        "A: Mostly I play cricket with my cousins. It's a great way to switch off after classes, and on Fridays we often play for hours in the field near our house.",
      ],
    },
    mistakes: [
      { en: "Very long answers that sound like a speech.", bn: "এত দীর্ঘ উত্তর যে বক্তৃতার মতো শোনায়।" },
      { en: "Repeating the question's words exactly (\"My favourite food is…\" every time).", bn: "প্রতিবার প্রশ্নের হুবহু word দিয়ে শুরু করা (\"My favourite food is…\")।" },
    ],
    handouts: ["speaking-part-1-topics.pdf", "speaking-hobbies.pdf", "speaking-favourites.pdf"],
  },
  {
    slug: "speaking-part-2-cue-card",
    skill: "speaking",
    title: { en: "Part 2: the cue card talk", bn: "Part 2: cue card-এ কথা বলা" },
    summary: {
      en: "You get a topic card, one minute to prepare and up to two minutes to talk without interruption. Use the bullet points as your plan.",
      bn: "একটি topic card, ১ মিনিট প্রস্তুতি আর বাধা ছাড়া সর্বোচ্চ ২ মিনিট কথা বলার সুযোগ পাবেন। Bullet point-গুলোকেই পরিকল্পনা হিসেবে ব্যবহার করুন।",
    },
    minutes: 6,
    points: [
      { en: "In the minute of preparation, write key words for each bullet, not full sentences.", bn: "প্রস্তুতির এক মিনিটে প্রতিটি bullet-এর জন্য key word লিখুন, পূর্ণ sentence নয়।" },
      { en: "Start with a clear opening: \"I'd like to talk about…\"", bn: "স্পষ্ট শুরু করুন: \"I'd like to talk about…\"" },
      { en: "Tell it like a story: when, where, who, what happened, how you felt.", bn: "গল্পের মতো বলুন: কখন, কোথায়, কে, কী হয়েছিল, কেমন লেগেছিল।" },
      { en: "The last bullet (\"explain why…\") deserves the most time: it shows your best language.", bn: "শেষ bullet (\"explain why…\")-এ সবচেয়ে বেশি সময় দিন: এখানেই আপনার সেরা ভাষা দেখানো যায়।" },
      { en: "Keep talking until the examiner stops you.", bn: "Examiner না থামানো পর্যন্ত কথা চালিয়ে যান।" },
    ],
    example: {
      title: { en: "Describe a place you visited recently", bn: "সম্প্রতি ঘুরে আসা একটি জায়গা" },
      lines: [
        "I'd like to talk about a trip to Sajek Valley last winter with my classmates.",
        "We took a night bus from Dhaka and then a jeep up the hills, which was an adventure in itself.",
        "What I remember most is waking up above the clouds; it felt like the hills were floating.",
        "I enjoyed it because it was the first trip I planned myself, and it taught me how to organise a group.",
      ],
    },
    mistakes: [
      { en: "Stopping after one minute.", bn: "এক মিনিট পরেই থেমে যাওয়া।" },
      { en: "Answering the bullets like a list without linking them.", bn: "Bullet-গুলোর উত্তর তালিকার মতো দেওয়া, কোনো সংযোগ ছাড়া।" },
    ],
    handouts: ["speaking-part-2-cue-card.pdf"],
  },
  {
    slug: "speaking-advanced-words",
    skill: "speaking",
    title: { en: "Ten words that lift your Speaking", bn: "Speaking উন্নত করার দশটি word" },
    summary: {
      en: "A few precise words, used naturally, raise your Lexical Resource score. Learn them with an example you would really say.",
      bn: "স্বাভাবিকভাবে ব্যবহৃত কয়েকটি নির্দিষ্ট word আপনার Lexical Resource score বাড়ায়। এমন উদাহরণসহ শিখুন যা আপনি সত্যিই বলবেন।",
    },
    minutes: 5,
    points: [
      { en: "Use a word only if you are sure of its meaning and how it fits in a sentence.", bn: "Word-এর অর্থ আর sentence-এ ব্যবহার নিশ্চিত হলে তবেই ব্যবহার করুন।" },
      { en: "One well-used advanced word is better than five forced ones.", bn: "জোর করে পাঁচটি word-এর চেয়ে ভালোভাবে ব্যবহৃত একটি advanced word ভালো।" },
    ],
    phrases: [
      { phrase: "a plethora of", meaning: { en: "a very large number of: \"Dhaka has a plethora of street-food stalls.\"", bn: "অনেক বেশি পরিমাণ" } },
      { phrase: "mesmerised", meaning: { en: "completely held by something beautiful: \"I was mesmerised by the sunset at Kuakata.\"", bn: "মুগ্ধ, মোহিত" } },
      { phrase: "breathtaking", meaning: { en: "extremely beautiful: \"The view from the hilltop was breathtaking.\"", bn: "শ্বাসরুদ্ধকর সুন্দর" } },
      { phrase: "however / moreover", meaning: { en: "linking contrast / adding a point", bn: "বৈপরীত্য / অতিরিক্ত point যোগ" } },
      { phrase: "an ardent fan of", meaning: { en: "a very enthusiastic supporter: \"I'm an ardent fan of the national cricket team.\"", bn: "অত্যন্ত উৎসাহী ভক্ত" } },
      { phrase: "from my perspective", meaning: { en: "in my opinion", bn: "আমার দৃষ্টিতে" } },
      { phrase: "ecstatic", meaning: { en: "extremely happy: \"I was ecstatic when I got my admission letter.\"", bn: "অত্যন্ত আনন্দিত" } },
      { phrase: "profound", meaning: { en: "deep and important: \"My grandfather's advice had a profound effect on me.\"", bn: "গভীর ও প্রভাবশালী" } },
      { phrase: "to embark on", meaning: { en: "to start something new: \"I'm about to embark on a degree in engineering.\"", bn: "নতুন কিছু শুরু করা" } },
    ],
    mistakes: [
      { en: "Using rare words in the wrong context (\"a plethora of my mother\").", bn: "ভুল context-এ দুর্লভ word ব্যবহার (\"a plethora of my mother\")।" },
      { en: "Mispronouncing a word you just learned. Check the pronunciation in a dictionary.", bn: "নতুন শেখা word ভুল উচ্চারণ করা। Dictionary-তে উচ্চারণ দেখে নিন।" },
    ],
    handouts: ["speaking-advanced-words-part-1.pdf", "speaking-advanced-words-part-2.pdf"],
  },
];
