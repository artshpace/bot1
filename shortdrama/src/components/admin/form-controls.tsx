import { useId } from "react";
import { cn } from "@/lib/utils";

const control =
  "w-full rounded-xl border border-border bg-surface px-3 text-base text-foreground outline-none transition-colors focus-visible:border-accent/70 md:text-sm";

type Base = { label: string; error?: string; hint?: string };

export function TextareaField({ label, error, hint, className, ...props }: Base & React.ComponentProps<"textarea">) {
  const id = useId();
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <textarea id={id} aria-invalid={error ? true : undefined} className={cn(control, "min-h-28 py-2.5", error && "border-accent")} {...props} />
      {error ? <p className="text-xs text-accent-text">{error}</p> : hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function SelectField({ label, error, hint, className, children, ...props }: Base & React.ComponentProps<"select">) {
  const id = useId();
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <select id={id} aria-invalid={error ? true : undefined} className={cn(control, "h-11", error && "border-accent")} {...props}>
        {children}
      </select>
      {error ? <p className="text-xs text-accent-text">{error}</p> : hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function CheckboxField({ label, hint, ...props }: { label: string; hint?: string } & React.ComponentProps<"input">) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface p-3">
      <input type="checkbox" className="mt-0.5 size-4 accent-[var(--accent)]" {...props} />
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
    </label>
  );
}
