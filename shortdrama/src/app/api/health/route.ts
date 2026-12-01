import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Liveness + database connectivity check (used after deploys). */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ status: "error", database: "not_configured" }, { status: 503 });
  }

  const supabase = await createClient();
  const { error } = await supabase.from("genres").select("id", { head: true, count: "exact" });

  if (error) {
    return NextResponse.json({ status: "error", database: "unreachable" }, { status: 503 });
  }
  return NextResponse.json({ status: "ok", database: "ok" });
}
