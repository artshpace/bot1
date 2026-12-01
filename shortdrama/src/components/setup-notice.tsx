export function SetupNotice() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-10">
      <h1 className="text-2xl font-bold">Supabase не настроен</h1>
      <p className="mt-3 text-muted">
        Скопируйте <code className="text-foreground">.env.example</code> в{" "}
        <code className="text-foreground">.env.local</code>, укажите ключи проекта Supabase и перезапустите
        сервер. Подробности — в README.md, раздел «Настройка Supabase».
      </p>
    </main>
  );
}
