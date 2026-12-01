import Image from "next/image";
import { cn } from "@/lib/utils";

type PosterProps = {
  src: string | null;
  title: string;
  sizes: string;
  priority?: boolean;
  className?: string;
};

/** Vertical 3:4 poster with a graceful fallback when no image is set. */
export function Poster({ src, title, sizes, priority = false, className }: PosterProps) {
  return (
    <div className={cn("relative aspect-[3/4] overflow-hidden rounded-card bg-surface-2", className)}>
      {src ? (
        <Image
          src={src}
          alt={`Постер: ${title}`}
          fill
          sizes={sizes}
          priority={priority}
          loading={priority ? undefined : "lazy"}
          className="object-cover"
        />
      ) : (
        <div
          aria-hidden
          className="absolute inset-0 flex items-end bg-gradient-to-br from-accent/40 via-surface-2 to-black p-3"
        >
          <span className="line-clamp-3 text-sm font-bold leading-tight text-white/90">{title}</span>
        </div>
      )}
    </div>
  );
}
