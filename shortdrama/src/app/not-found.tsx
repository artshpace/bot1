import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/feedback/empty-state";

export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center">
      <EmptyState
        icon={SearchX}
        title="Страница не найдена"
        description="Возможно, сериал снят с публикации или ссылка устарела."
        action={
          <Button asChild variant="secondary">
            <Link href="/">На главную</Link>
          </Button>
        }
      />
    </main>
  );
}
