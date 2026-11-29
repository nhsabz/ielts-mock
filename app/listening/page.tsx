import type { Metadata } from "next";
import { SkillPlaceholder } from "@/components/skill-placeholder";

export const metadata: Metadata = { title: "Listening" };

export default function ListeningPage() {
  return <SkillPlaceholder skill="listening" />;
}
