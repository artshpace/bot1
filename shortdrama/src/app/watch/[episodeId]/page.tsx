import type { Metadata } from "next";
import { ComingSoon } from "@/components/feedback/coming-soon";

export const metadata: Metadata = { title: "Просмотр" };

export default function WatchPage() {
  return (
    <main className="flex flex-1 items-center justify-center">
      <ComingSoon title="Видеоплеер" stage={3} />
    </main>
  );
}
