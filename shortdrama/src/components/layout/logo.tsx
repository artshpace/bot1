import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" aria-label="ShortDrama — на главную" className={cn("text-xl font-extrabold tracking-tight", className)}>
      Short<span className="text-accent-text">Drama</span>
    </Link>
  );
}
