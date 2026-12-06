import sample from "../../eval/samples/sample-task2-weaker.json";
import type { GradingResultView } from "../db/grading";
import { taskBand } from "../grading/bands";
import { CRITERIA, type WritingGrade } from "../grading/schema";

/**
 * The example on /demo and the landing page: an original Task 2 essay (also
 * used as an eval sample) with feedback written by hand in the exact shape the
 * AI grader returns, so visitors see the real report without an AI call.
 */
export const demoPrompt: string = sample.prompt;
export const demoEssay: string = sample.essay;

export const demoGrade: WritingGrade = {
  criteria: {
    taskResponse: {
      evidence: [
        "In my opinion, I think children should start school at five or six years.",
        "For example, my cousin started school when he was three years old",
      ],
      band: 6,
      comment:
        "Both views are discussed and your opinion is clear. The ideas are relevant but not developed far enough: a single example about your cousin can't show that starting early works in general.",
    },
    coherenceCohesion: {
      evidence: ["First, there are some advantage", "On the other hand,", "In conclusion,"],
      band: 6,
      comment:
        "Clear paragraphs with one main idea each and a logical order. Linking words are correct but simple and repeated (First, Also, On the other hand). Link ideas inside paragraphs too, not only at their start.",
    },
    lexicalResource: {
      evidence: ["small children brain is like a sponge", "very good in english and maths"],
      band: 5.5,
      comment:
        "Vocabulary is adequate for the topic but often general (good, small, many things). Some word choices and collocations are wrong, and words are repeated instead of varied.",
    },
    grammaticalRange: {
      evidence: ["some people think children is too small for school", "Starting early help children to learn more"],
      band: 5,
      comment:
        "You use some complex sentences, but subject–verb agreement and plural errors are frequent. They don't stop the reader understanding you, but they hold the band down.",
    },
  },
  overallBand: 5.5,
  errors: [
    {
      quote: "discuss both side",
      correction: "discuss both sides",
      reason: "After “both”, the noun must be plural.",
      criterion: "grammaticalRange",
    },
    {
      quote: "there are some advantage for starting school young",
      correction: "there are some advantages to starting school young",
      reason: "“Some” with a countable noun needs the plural, and we say “advantages to” doing something.",
      criterion: "grammaticalRange",
    },
    {
      quote: "small children brain is like a sponge",
      correction: "young children's brains are like sponges",
      reason: "Use the possessive (children's) and keep the plural throughout. “Young” is more natural than “small” for age.",
      criterion: "grammaticalRange",
    },
    {
      quote: "very good in english and maths",
      correction: "very good at English and maths",
      reason: "The collocation is “good at” a subject. Names of languages start with a capital letter.",
      criterion: "lexicalResource",
    },
    {
      quote: "children is too small for school",
      correction: "children are too young for school",
      reason: "“Children” is plural, so the verb is “are”. “Young” describes age; “small” describes size.",
      criterion: "grammaticalRange",
    },
    {
      quote: "they can feel stress",
      correction: "they may feel stressed",
      reason: "People feel “stressed” (adjective). “May” shows this is a possibility, not a certainty.",
      criterion: "lexicalResource",
    },
    {
      quote: "In my opinion, I think",
      correction: "In my opinion,",
      reason: "“In my opinion” and “I think” say the same thing. Use one of them.",
      criterion: "lexicalResource",
    },
    {
      quote: "ready for sit in the class",
      correction: "ready to sit in a classroom",
      reason: "“Ready” is followed by “to” + verb.",
      criterion: "grammaticalRange",
    },
    {
      quote: "Starting early help children",
      correction: "Starting early helps children",
      reason: "“Starting early” is a singular subject, so the verb takes -s.",
      criterion: "grammaticalRange",
    },
    {
      quote: "starting late give them",
      correction: "starting late gives them",
      reason: "Same rule: a singular subject needs a verb with -s.",
      criterion: "grammaticalRange",
    },
  ],
  topFixes: [
    {
      title: "Check every verb against its subject",
      explanation:
        "Most of your grammar errors are subject–verb agreement: “children is”, “starting early help”. Before you finish, find the subject of each sentence and check its verb.",
      explanationBn:
        "আপনার বেশিরভাগ grammar ভুল subject–verb agreement-এর: “children is”, “starting early help”। শেষ করার আগে প্রতিটি sentence-এর subject খুঁজে তার verb মিলিয়ে দেখুন। Subject singular হলে verb-এ -s লাগে, plural হলে লাগে না।",
    },
    {
      title: "Explain your ideas, don't only give an example",
      explanation:
        "Each body paragraph makes a point and gives one example, then moves on. Add a sentence that explains why the point is true and what it means for children, so the idea is fully developed.",
      explanationBn:
        "প্রতিটি body paragraph-এ একটি point আর একটি example আছে, তারপর আপনি পরের কথায় চলে যান। Point-টি কেন সত্য আর শিশুদের জন্য এর মানে কী, তা ব্যাখ্যা করে একটি sentence যোগ করুন, যাতে idea পুরোপুরি develop হয়।",
    },
    {
      title: "Use plurals and topic words precisely",
      explanation:
        "Write plurals after words like “both”, “some” and “many”, and choose the exact word: “young” for age, “stressed” for a feeling, “good at” a subject.",
      explanationBn:
        "“both”, “some”, “many”-এর পরে noun-এর plural লিখুন। আর ঠিক শব্দটি বেছে নিন: বয়সের জন্য “young”, অনুভূতির জন্য “stressed”, কোনো subject-এ দক্ষতার জন্য “good at”।",
    },
  ],
  summary:
    "A clear answer that discusses both views and gives an opinion. Grammar errors and simple vocabulary keep it at band 5.5; fixing subject–verb agreement and developing each idea would move it towards 6.5.",
};

export const demoResult: GradingResultView = {
  band: taskBand(demoGrade),
  bands: Object.fromEntries(CRITERIA.map((c) => [c, demoGrade.criteria[c].band])) as GradingResultView["bands"],
  grade: demoGrade,
  provider: "example",
  model: "written by hand",
};
