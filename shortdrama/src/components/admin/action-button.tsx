"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/admin/context";

type Props = {
  action: () => Promise<ActionResult>;
  children: React.ReactNode;
  /** Ask for confirmation first (native dialog: works everywhere, accessible). */
  confirm?: string;
  variant?: "default" | "secondary" | "outline" | "ghost";
  size?: "default" | "sm" | "icon";
  label?: string;
  className?: string;
  /** Navigate after success (e.g. after deleting the current entity). */
  redirectTo?: string;
};

/** Button bound to a server action, with pending state and inline error. */
export function ActionButton({ action, children, confirm, variant = "secondary", size = "sm", label, className, redirectTo }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <span className="inline-flex flex-col items-start">
      <Button
        type="button"
        variant={variant}
        size={size}
        aria-label={label}
        title={label}
        disabled={pending}
        className={className}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          setError(null);
          startTransition(async () => {
            const result = await action();
            if (!result.ok) {
              setError(result.error);
              return;
            }
            if (redirectTo) router.push(redirectTo);
            else router.refresh();
          });
        }}
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : children}
      </Button>
      {error && (
        <span role="alert" className="mt-1 text-xs text-accent-text">
          {error}
        </span>
      )}
    </span>
  );
}
