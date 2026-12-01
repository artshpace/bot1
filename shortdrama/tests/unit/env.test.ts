import { describe, expect, it } from "vitest";
import { EnvError, parsePublicEnv } from "@/lib/env";
import { parseServerEnv } from "@/lib/env.server";

const KEY = "sb_publishable_0123456789abcdefghij";

describe("parsePublicEnv", () => {
  it("parses a complete configuration", () => {
    const env = parsePublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: KEY,
      NEXT_PUBLIC_SITE_URL: "https://shortdrama.example",
    });
    expect(env.NEXT_PUBLIC_SITE_URL).toBe("https://shortdrama.example");
  });

  it("falls back to the legacy anon key and default site url", () => {
    const env = parsePublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: KEY,
    });
    expect(env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).toBe(KEY);
    expect(env.NEXT_PUBLIC_SITE_URL).toBe("http://localhost:3000");
  });

  it("reports missing values without leaking them", () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_SUPABASE_URL: "not-a-url" })).toThrow(EnvError);
    expect(() => parsePublicEnv({ NEXT_PUBLIC_SUPABASE_URL: "not-a-url" })).not.toThrow(/not-a-url/);
  });
});

describe("parseServerEnv", () => {
  it("accepts the legacy service role variable and applies defaults", () => {
    const env = parseServerEnv({ SUPABASE_SERVICE_ROLE_KEY: "x".repeat(40) });
    expect(env.VIDEO_SIGNED_URL_TTL_SECONDS).toBe(7200);
  });

  it("rejects out-of-range TTL", () => {
    expect(() => parseServerEnv({ SUPABASE_SECRET_KEY: "x".repeat(40), VIDEO_SIGNED_URL_TTL_SECONDS: "5" })).toThrow(
      EnvError,
    );
  });
});
