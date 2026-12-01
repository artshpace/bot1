import type { Metadata } from "next";
import { ComingSoon } from "@/components/feedback/coming-soon";

export const metadata: Metadata = { title: "История просмотров" };

export default function HistoryPage() {
  return <ComingSoon title="История просмотров" stage={4} />;
}
