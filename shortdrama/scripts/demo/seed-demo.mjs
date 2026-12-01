#!/usr/bin/env node
// Uploads the demo catalogue to a Supabase project.
//
//   npm run seed:demo                  # create missing demo series
//   npm run seed:demo -- --reset       # delete demo series (by slug) and recreate them
//   npm run seed:demo -- --dry-run     # print the plan, touch nothing
//
// Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY),
// e.g. in .env.local. Media are generated with ffmpeg on first run (DEMO_EPISODE_SECONDS, default 75).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { DEMO_EPISODES, DEMO_SERIES, buildDemoPlan } from "./content.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = new Set(process.argv.slice(2));
const DRY = args.has("--dry-run");
const RESET = args.has("--reset");
const MEDIA = path.resolve(ROOT, process.env.DEMO_MEDIA_DIR ?? ".demo-media");
const SECONDS = Number(process.env.DEMO_EPISODE_SECONDS ?? 75);

const plan = buildDemoPlan();

if (DRY) {
  for (const s of plan) {
    console.log(`• ${s.title} (${s.slug}) — ${s.genres.join(", ")}, ${s.status}${s.is_featured ? ", рекомендуем" : ""}`);
    for (const e of s.episodes) console.log(`    ${e.episode_number}. ${e.title} [${e.access_type}] ← ${e.video}`);
  }
  console.log(`\nDry run: ${plan.length} series, ${plan.length * DEMO_EPISODES} episodes. Media dir: ${MEDIA}`);
  process.exit(0);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (see .env.example).");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

function ensureMedia() {
  const missing = plan.flatMap((s) => [s.poster, ...s.episodes.map((e) => e.video)]).filter((f) => !fs.existsSync(path.join(MEDIA, f)));
  if (missing.length === 0) return;
  console.log(`Generating demo media (${SECONDS}s per episode) into ${MEDIA} …`);
  execFileSync("bash", [path.join(ROOT, "scripts/demo/generate-media.sh"), MEDIA, String(SECONDS), String(DEMO_EPISODES)], { stdio: "inherit" });
}

function durationOf(file) {
  try {
    const out = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString();
    return Math.round(Number(out));
  } catch {
    return SECONDS;
  }
}

async function must(promise, what) {
  const { data, error } = await promise;
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
}

async function upload(bucket, objectPath, file, contentType) {
  await must(db.storage.from(bucket).upload(objectPath, fs.readFileSync(file), { contentType, upsert: true, cacheControl: "31536000" }), `upload ${bucket}/${objectPath}`);
}

async function removeSeries(slug) {
  const series = await must(db.from("series").select("id").eq("slug", slug).maybeSingle(), `find ${slug}`);
  if (!series) return;
  const episodes = await must(db.from("episodes").select("id").eq("series_id", series.id), "episodes");
  for (const [bucket, prefixes] of [
    ["posters", [series.id]],
    ["thumbnails", episodes.map((e) => e.id)],
    ["videos", episodes.map((e) => `${series.id}/${e.id}`)],
  ]) {
    for (const prefix of prefixes) {
      const files = await must(db.storage.from(bucket).list(prefix), `list ${bucket}`);
      if (files.length) await must(db.storage.from(bucket).remove(files.map((f) => `${prefix}/${f.name}`)), `remove ${bucket}`);
    }
  }
  await must(db.from("series").delete().eq("id", series.id), `delete ${slug}`);
  console.log(`  removed ${slug}`);
}

async function main() {
  ensureMedia();
  const genres = await must(db.from("genres").select("id, slug"), "genres");
  const genreId = new Map(genres.map((g) => [g.slug, g.id]));
  if (genreId.size === 0) throw new Error("No genres found: apply supabase/seed.sql first.");

  for (const [index, s] of plan.entries()) {
    if (RESET) await removeSeries(s.slug);
    const existing = await must(db.from("series").select("id").eq("slug", s.slug).maybeSingle(), "lookup");
    if (existing) {
      console.log(`= ${s.title}: already exists (use --reset to recreate)`);
      continue;
    }

    const series = await must(
      db
        .from("series")
        .insert({ slug: s.slug, title: s.title, description: s.description, status: s.status, is_featured: s.is_featured, is_published: false, sort_order: index + 1 })
        .select("id")
        .single(),
      `insert ${s.slug}`,
    );
    const genreRows = s.genres.filter((g) => genreId.has(g)).map((g, position) => ({ series_id: series.id, genre_id: genreId.get(g), position }));
    if (genreRows.length) await must(db.from("series_genres").insert(genreRows), "series genres");

    const posterPath = `${series.id}/poster.jpg`;
    await upload("posters", posterPath, path.join(MEDIA, s.poster), "image/jpeg");
    const posterUrl = db.storage.from("posters").getPublicUrl(posterPath).data.publicUrl;

    for (const e of s.episodes) {
      const file = path.join(MEDIA, e.video);
      const episode = await must(
        db
          .from("episodes")
          .insert({
            series_id: series.id,
            episode_number: e.episode_number,
            title: e.title,
            duration_seconds: durationOf(file),
            access_type: e.access_type,
            is_published: true,
          })
          .select("id")
          .single(),
        `episode ${e.episode_number}`,
      );
      const videoPath = `${series.id}/${episode.id}/${e.episode_number}.mp4`;
      await upload("videos", videoPath, file, "video/mp4");
      await must(
        db.from("episode_sources").insert({ episode_id: episode.id, kind: "storage", storage_path: videoPath, mime_type: "video/mp4", size_bytes: fs.statSync(file).size }),
        "episode source",
      );
      process.stdout.write(".");
    }

    // Publish last, so a half-seeded series is never visible.
    await must(db.from("series").update({ poster_url: posterUrl, is_published: true }).eq("id", series.id), "publish");
    console.log(` ✓ ${s.title}`);
  }
  console.log(`\nDone: ${DEMO_SERIES.length} demo series. Open the site or /admin/series to check.`);
}

main().catch((error) => {
  console.error(`\n✗ ${error.message}`);
  process.exit(1);
});
