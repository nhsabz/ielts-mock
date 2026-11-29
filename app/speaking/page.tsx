import type { Metadata } from "next";
import { SkillPlaceholder } from "@/components/skill-placeholder";

export const metadata: Metadata = { title: "Speaking" };

export default function SpeakingPage() {
  return <SkillPlaceholder skill="speaking" />;
}
