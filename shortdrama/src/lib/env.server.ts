import "server-only";
import { z } from "zod";
import { EnvError } from "./env";

const serverSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(20),
  VIDEO_SIGNED_URL_TTL_SECONDS: z.coerce.number().int().min(60).max(86_400).default(7_200),
});

export type ServerEnv = z.infer<typeof serverSchema>;

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const parsed = serverSchema.safeParse({
    // Legacy projects use the "service_role" JWT instead of a secret key.
    SUPABASE_SECRET_KEY: source.SUPABASE_SECRET_KEY || source.SUPABASE_SERVICE_ROLE_KEY,
    VIDEO_SIGNED_URL_TTL_SECONDS: source.VIDEO_SIGNED_URL_TTL_SECONDS || undefined,
  });
  if (!parsed.success) {
    throw new EnvError(
      `Invalid server environment: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`,
    );
  }
  return parsed.data;
}

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env);
  return cached;
}
