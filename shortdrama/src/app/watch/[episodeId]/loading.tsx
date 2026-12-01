import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black" role="status" aria-label="Загрузка серии">
      <Loader2 className="size-10 animate-spin text-white/70" />
    </div>
  );
}
