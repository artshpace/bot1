import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env.server";
import type { PlaybackSource } from "@/lib/player/types";
import { toAccessStatus } from "./mappers";

type SupabaseServer = Awaited<ReturnType<typeof createClient>>;

const VIDEO_BUCKET = "videos";

/**
 * Resolves a playable URL for an episode on behalf of the current user.
 * Access is decided by the database (get_episode_source); the privileged
 * client is used only afterwards, to sign a short-lived URL.
 */
export async function resolveEpisodeSource(supabase: SupabaseServer, episodeId: string): Promise<PlaybackSource> {
  const { data, error } = await supabase.rpc("get_episode_source", { p_episode_id: episodeId });
  if (error) {
    console.error("get_episode_source failed", error.code);
    return { status: "error" };
  }

  const row = data?.[0];
  const status = row?.status === "no_source" ? "no_source" : toAccessStatus(row?.status);
  if (!row || status !== "ok") {
    return { status: status === "ok" ? "error" : status };
  }

  if (row.kind === "storage" && row.storage_path) {
    const { data: signed, error: signError } = await createAdminClient()
      .storage.from(VIDEO_BUCKET)
      .createSignedUrl(row.storage_path, serverEnv().VIDEO_SIGNED_URL_TTL_SECONDS);
    if (signError || !signed) {
      console.error("createSignedUrl failed", signError?.message);
      return { status: "error" };
    }
    return { status: "ok", url: signed.signedUrl, kind: "file", mimeType: row.mime_type };
  }

  if ((row.kind === "external" || row.kind === "hls") && row.external_url) {
    return { status: "ok", url: row.external_url, kind: row.kind === "hls" ? "hls" : "file", mimeType: row.mime_type };
  }
  return { status: "no_source" };
}
