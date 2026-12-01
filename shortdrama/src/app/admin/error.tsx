"use client";

import { Button } from "@/components/ui/button";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="py-16 text-center">
      <h1 className="text-xl font-bold">Не удалось загрузить данные</h1>
      <p className="mt-2 text-sm text-muted">{error.digest ? `Код ошибки: ${error.digest}` : "Проверьте подключение и повторите."}</p>
      <Button className="mt-6" onClick={reset}>
        Повторить
      </Button>
    </div>
  );
}
