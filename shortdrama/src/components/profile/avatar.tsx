import { cn } from "@/lib/utils";

type Props = { url: string | null; name: string | null; size?: "sm" | "lg"; className?: string };

/** User avatar with an initial-letter fallback. */
export function Avatar({ url, name, size = "sm", className }: Props) {
  const initial = (name?.trim()[0] ?? "?").toUpperCase();
  const dims = size === "lg" ? "size-20 text-2xl" : "size-8 text-sm";
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- user-uploaded avatars are small; skip the optimiser
    <img src={url} alt="" className={cn("shrink-0 rounded-full object-cover", dims, className)} />
  ) : (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-full bg-accent font-bold text-accent-foreground", dims, className)}>
      {initial}
    </span>
  );
}
