"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { importGuestProgressAction } from "@/lib/actions/profile";
import { LOCAL_PROGRESS_KEY, readLocalProgress } from "@/lib/progress/local";
import { storeToImportItems } from "@/lib/progress/import";
import { LOCAL_PROGRESS_EVENT } from "@/hooks/use-local-progress";

let inFlight: Promise<void> | null = null;

/**
 * Moves progress a guest collected in this browser into the account once the
 * server reports a signed-in user, then clears the local copy.
 */
export function GuestProgressSync({ userId }: { userId: string | null }) {
  const router = useRouter();

  useEffect(() => {
    if (!userId || inFlight) return;
    const items = storeToImportItems(readLocalProgress());
    if (items.length === 0) return;

    inFlight = importGuestProgressAction(items)
      .then((result) => {
        if (!result.ok) return;
        try {
          window.localStorage.removeItem(LOCAL_PROGRESS_KEY);
        } catch {
          // storage unavailable
        }
        window.dispatchEvent(new Event(LOCAL_PROGRESS_EVENT));
        if (result.imported > 0) router.refresh();
      })
      .catch(() => undefined)
      .finally(() => {
        inFlight = null;
      });
  }, [userId, router]);

  return null;
}
