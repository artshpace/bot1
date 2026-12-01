import type { Metadata } from "next";
import { ComingSoon } from "@/components/feedback/coming-soon";

export const metadata: Metadata = { title: "Избранное" };

export default function FavoritesPage() {
  return <ComingSoon title="Избранное" stage={4} />;
}
