import Link from "next/link";
import { connection } from "next/server";
import { Clapperboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/feedback/empty-state";
import { SetupNotice } from "@/components/setup-notice";
import { SeriesRail } from "@/components/series/series-rail";
import { GuestContinueRail } from "@/components/series/guest-continue-rail";
import { getCurrentUser } from "@/lib/auth";
import { getHomeFeed } from "@/lib/data/home";
import { isSupabaseConfigured } from "@/lib/env";

export default async function HomePage() {
  await connection();
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const user = await getCurrentUser();
  const sections = await getHomeFeed(user?.id ?? null);
  const hasContinueSection = sections.some((s) => s.kind === "continue");

  if (sections.length === 0) {
    return (
      <EmptyState
        icon={Clapperboard}
        title="Скоро здесь появятся сериалы"
        description="Контент ещё не опубликован. Загляните чуть позже."
        action={
          <Button asChild variant="secondary">
            <Link href="/catalog">Открыть каталог</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="pt-2">
      {!user && !hasContinueSection && <GuestContinueRail />}
      {sections.map((section, index) => (
        <SeriesRail key={section.id} section={section} priority={index === 0} />
      ))}
    </div>
  );
}
