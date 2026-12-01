import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { resolveEpisodeSource } from "@/lib/data/playback";
import { isUuid } from "@/lib/data/watch";
import { createClient } from "@/lib/supabase/server";
import type { PlaybackSource } from "@/lib/player/types";

const HTTP_STATUS: Record<PlaybackSource["status"], number> = {
  ok: 200,
  login_required: 401,
  locked: 403,
  not_found: 404,
  no_source: 404,
  error: 502,
};

/** Playback source for one episode (used when switching episodes in the player). */
export async function GET(_request: Request, ctx: RouteContext<"/api/episodes/[episodeId]/source">) {
  const { episodeId } = await ctx.params;
  const headers = { "Cache-Control": "private, no-store" };

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ status: "error" } satisfies PlaybackSource, { status: 503, headers });
  }
  if (!isUuid(episodeId)) {
    return NextResponse.json({ status: "not_found" } satisfies PlaybackSource, { status: 404, headers });
  }

  const source = await resolveEpisodeSource(await createClient(), episodeId);
  return NextResponse.json(source, { status: HTTP_STATUS[source.status], headers });
}
