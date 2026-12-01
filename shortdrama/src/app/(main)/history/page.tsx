import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/feedback/empty-state";
import { ClearHistoryButton } from "@/components/profile/clear-history-button";
import { HistoryList } from "@/components/series/history-list";
import { requireUser } from "@/lib/auth";
import { getWatchHistory } from "@/lib/data/user";

export const metadata: Metadata = { title: "История просмотров" };

export default async function HistoryPage() {
  await connection();
  await requireUser("/history");
  const history = await getWatchHistory(50);

  return (
    <div className="mx-auto max-w-3xl px-4 pt-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">История просмотров</h1>
        {history.length > 0 && <ClearHistoryButton />}
      </div>
      {history.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="Вы ещё ничего не смотрели"
          description="Начните любой сериал — он появится здесь, и вы сможете продолжить с того же места."
          action={
            <Button asChild variant="secondary">
              <Link href="/">На главную</Link>
            </Button>
          }
        />
      ) : (
        <div className="mt-3">
          <HistoryList items={history} />
        </div>
      )}
    </div>
  );
}
