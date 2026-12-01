"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setFavorite } from "@/lib/actions/favorites";
import { loginUrl } from "@/lib/routes";
import { cn } from "@/lib/utils";

type Props = {
  seriesId: string;
  initialFavorite: boolean;
  isAuthenticated: boolean;
  returnTo: string;
};

export function FavoriteButton({ seriesId, initialFavorite, isAuthenticated, returnTo }: Props) {
  const [favorite, setFavoriteState] = useState(initialFavorite);
  const [optimistic, setOptimistic] = useOptimistic(favorite);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const label = optimistic ? "Убрать из избранного" : "Добавить в избранное";
  const icon = <Heart className={cn("size-5", optimistic && "fill-accent text-accent-text")} aria-hidden />;

  if (!isAuthenticated) {
    return (
      <Button asChild variant="secondary" size="icon" className="size-12" aria-label={label} title="Войдите, чтобы добавить в избранное">
        <Link href={loginUrl(returnTo)}>{icon}</Link>
      </Button>
    );
  }

  const toggle = () => {
    const next = !favorite;
    setError(null);
    startTransition(async () => {
      setOptimistic(next);
      const result = await setFavorite({ seriesId, favorite: next });
      if (result.ok) {
        setFavoriteState(result.favorite);
      } else {
        setError("Не удалось обновить избранное");
      }
    });
  };

  return (
    <div className="relative">
      <Button
        variant="secondary"
        size="icon"
        className="size-12"
        aria-label={label}
        aria-pressed={optimistic}
        title={label}
        disabled={pending}
        onClick={toggle}
      >
        {icon}
      </Button>
      {error && (
        <p role="alert" className="absolute right-0 top-full mt-2 w-max text-xs text-accent-text">
          {error}
        </p>
      )}
    </div>
  );
}
