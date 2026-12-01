"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { clearHistoryAction } from "@/lib/actions/profile";

export function ClearHistoryButton() {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
        Очистить
      </Button>
    );
  }
  return (
    <div className="flex items-center gap-2">
      {error && <span role="alert" className="text-xs text-accent-text">Ошибка</span>}
      <Button variant="ghost" size="sm" onClick={() => setConfirming(false)} disabled={pending}>
        Отмена
      </Button>
      <Button
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await clearHistoryAction();
            setError(!result.ok);
            if (result.ok) setConfirming(false);
          })
        }
      >
        Удалить историю
      </Button>
    </div>
  );
}
