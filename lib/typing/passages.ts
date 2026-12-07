/**
 * Original practice texts in the style of IELTS Task 2 answers, written for
 * OpenMock. Plain ASCII punctuation only, so every character can be typed on
 * a normal keyboard.
 */
export const TYPING_PASSAGES: readonly string[] = [
  "Many people believe that technology has made our lives easier, but it has also created new problems. Smartphones allow us to stay in touch with friends and family wherever we are. However, they can also distract us from the people who are sitting next to us.",
  "Governments in many countries are trying to reduce traffic in their cities. Some have built new metro lines, while others charge drivers a fee to enter the city centre. In my view, better public transport is the most effective solution in the long term.",
  "It is often argued that children should learn a foreign language at primary school. Young learners can copy sounds more easily than adults, and they are less afraid of making mistakes. On the other hand, they may need more time to master their first language.",
  "Tourism brings money and jobs to many developing countries. Hotels, restaurants and local guides all benefit when visitors arrive. However, large numbers of tourists can damage historic sites and push up the cost of living for local people.",
  "Some people think that university education should be free for all students. This would give young people from poor families the same chances as everyone else. Others argue that the cost to taxpayers would be too high, and that graduates should pay for their own degrees.",
  "The number of people working from home has increased sharply in recent years. Employees save time and money because they no longer travel to the office every day. Nevertheless, some workers feel lonely, and it can be harder to separate work from family life.",
  "Climate change is one of the most serious problems facing the world today. Rising temperatures are causing floods, droughts and stronger storms in many regions. Individuals can help by using less energy, but governments and companies must take the lead.",
  "In many cities, old buildings are being replaced by modern offices and apartments. Supporters say this provides much-needed housing and makes cities more attractive to investors. Critics believe that historic buildings are part of a city's identity and should be protected.",
];

/** The practice text: every passage once, starting from the given one, so even fast typists don't run out. */
export function typingText(start: number): string {
  const n = TYPING_PASSAGES.length;
  const first = ((start % n) + n) % n;
  return [...TYPING_PASSAGES.slice(first), ...TYPING_PASSAGES.slice(0, first)].join(" ");
}
