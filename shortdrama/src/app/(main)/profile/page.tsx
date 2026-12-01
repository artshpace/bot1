import type { Metadata } from "next";
import { ComingSoon } from "@/components/feedback/coming-soon";

export const metadata: Metadata = { title: "Профиль" };

export default function ProfilePage() {
  return <ComingSoon title="Профиль" stage={4} />;
}
