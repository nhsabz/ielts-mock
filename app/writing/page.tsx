import type { Metadata } from "next";
import { SkillPlaceholder } from "@/components/skill-placeholder";

export const metadata: Metadata = { title: "Writing" };

export default function WritingPage() {
  return <SkillPlaceholder skill="writing" />;
}
