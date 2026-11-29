export const SKILLS = ["reading", "listening", "writing", "speaking"] as const;

export type Skill = (typeof SKILLS)[number];
