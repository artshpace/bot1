"use client";

import { useEffect } from "react";
import { WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/feedback/empty-state";

export default function MainError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <EmptyState
      icon={WifiOff}
      title="Не удалось загрузить данные"
      description="Проверьте подключение к интернету и попробуйте ещё раз."
      action={<Button onClick={reset}>Повторить</Button>}
    />
  );
}
