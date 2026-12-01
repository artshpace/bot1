import { CheckCircle2, CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FormState } from "@/lib/auth-forms/schemas";

export function FormMessage({ state, className }: { state: Pick<FormState, "status" | "message">; className?: string }) {
  if (!state.message || state.status === "idle") return null;
  const success = state.status === "success";
  return (
    <p
      role={success ? "status" : "alert"}
      className={cn(
        "flex items-start gap-2 rounded-xl border p-3 text-sm",
        success ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200" : "border-accent/40 bg-accent/10 text-foreground",
        className,
      )}
    >
      {success ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden /> : <CircleAlert className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden />}
      {state.message}
    </p>
  );
}
