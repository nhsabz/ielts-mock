import type { Metadata } from "next";
import { SkillPlaceholder } from "@/components/skill-placeholder";

export const metadata: Metadata = { title: "Reading" };

export default function ReadingPage() {
  return <SkillPlaceholder skill="reading" />;
}
