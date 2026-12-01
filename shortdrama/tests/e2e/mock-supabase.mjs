// Test double for the Supabase HTTP API used by end-to-end tests.
// Serves canned catalog data, playback RPCs and signed video URLs from
// tests/e2e/.media (generate with: scripts/demo/generate-media.sh tests/e2e/.media 4 5).
// It is NOT a database: access rules are covered by supabase/tests (SQL).
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.env.MOCK_SUPABASE_PORT ?? 54399);
const BASE = `http://127.0.0.1:${PORT}`;
const MEDIA = path.join(path.dirname(new URL(import.meta.url).pathname), ".media");

const genre = { id: "11111111-1111-4111-8111-111111111111", name: "Драма", slug: "drama" };
const SERIES_ID = "22222222-2222-4222-8222-222222222222";
const series = {
  id: SERIES_ID,
  slug: "bride",
  title: "Невеста миллиардера",
  description: "Тестовый сериал для e2e.",
  poster_url: `${BASE}/storage/v1/object/public/posters/1.jpg`,
  status: "ongoing",
  episodes_count: 5,
  views_count: 10,
  is_featured: true,
  is_published: true,
  published_at: "2026-01-01T00:00:00Z",
  series_genres: [{ position: 0, genres: genre }],
};
const episodes = [1, 2, 3, 4, 5].map((n) => ({
  id: `33333333-3333-4333-8333-00000000000${n}`,
  series_id: SERIES_ID,
  episode_number: n,
  title: n === 2 ? "Встреча" : null,
  duration_seconds: 4,
  thumbnail_url: null,
  access_type: n <= 3 ? "free" : "locked",
  price: 0,
}));
const accessOf = (e) => (e.access_type === "free" ? "ok" : "login_required");

const calls = { record_episode_view: 0, complete_episode_view: 0, sign: 0 };

function json(res, status, body, headers = {}) {
  res.writeHead(status, { "content-type": "application/json", ...headers });
  res.end(JSON.stringify(body));
}

function serveFile(req, res, file, type) {
  if (!fs.existsSync(file)) return json(res, 404, { message: "missing media, see header comment" });
  const size = fs.statSync(file).size;
  const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? "");
  if (range) {
    const start = Number(range[1] || 0);
    const end = range[2] ? Number(range[2]) : size - 1;
    res.writeHead(206, { "content-type": type, "content-range": `bytes ${start}-${end}/${size}`, "accept-ranges": "bytes", "content-length": end - start + 1 });
    return fs.createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { "content-type": type, "content-length": size, "accept-ranges": "bytes" });
  fs.createReadStream(file).pipe(res);
}

async function body(req) {
  let data = "";
  for await (const chunk of req) data += chunk;
  return data ? JSON.parse(data) : {};
}

http
  .createServer(async (req, res) => {
    res.setHeader("access-control-allow-origin", "*");
    res.setHeader("access-control-allow-headers", "*");
    res.setHeader("access-control-allow-methods", "GET,POST,PATCH,DELETE,OPTIONS");
    res.setHeader("access-control-expose-headers", "content-range");
    if (req.method === "OPTIONS") return res.writeHead(204).end();

    const url = new URL(req.url, BASE);
    const p = url.pathname;
    const single = (req.headers.accept ?? "").includes("vnd.pgrst.object");
    const one = (row) => (single ? (row ? json(res, 200, row) : json(res, 406, { code: "PGRST116", message: "0 rows" })) : json(res, 200, row ? [row] : []));

    if (p === "/__calls") return json(res, 200, calls);
    if (p === "/__reset") {
      Object.keys(calls).forEach((k) => (calls[k] = 0));
      return json(res, 200, calls);
    }

    if (p.startsWith("/storage/v1/object/public/posters/")) return serveFile(req, res, path.join(MEDIA, "posters", path.basename(p)), "image/jpeg");
    if (p.startsWith("/storage/v1/object/sign/videos/") && req.method === "POST") {
      calls.sign++;
      const objectPath = p.replace("/storage/v1/object/sign/videos/", "");
      return json(res, 200, { signedURL: `/object/sign/videos/${objectPath}?token=test` });
    }
    if (p.startsWith("/storage/v1/object/sign/videos/")) return serveFile(req, res, path.join(MEDIA, "videos", path.basename(p)), "video/mp4");

    if (p === "/rest/v1/genres") return json(res, 200, [genre]);
    if (p === "/rest/v1/home_sections") return json(res, 200, [{ id: "h1", title: "Популярное", kind: "popular", genre_id: null, item_limit: 12, genres: null }]);
    if (p === "/rest/v1/series") {
      const slug = url.searchParams.get("slug");
      if (slug) return one(slug === `eq.${series.slug}` ? series : null);
      return json(res, 200, [series], { "content-range": "0-0/1" });
    }
    if (p === "/rest/v1/episodes") {
      const id = url.searchParams.get("id");
      if (id) {
        const e = episodes.find((x) => `eq.${x.id}` === id);
        return one(e ? { id: e.id, series_id: SERIES_ID, series } : null);
      }
      return json(res, 200, episodes);
    }
    if (p === "/rest/v1/rpc/series_episode_access") return json(res, 200, episodes.map((e) => ({ episode_id: e.id, status: accessOf(e) })));
    if (p === "/rest/v1/rpc/get_trending_series_ids") return json(res, 200, []);
    if (p === "/rest/v1/rpc/get_episode_source") {
      const { p_episode_id } = await body(req);
      const e = episodes.find((x) => x.id === p_episode_id);
      if (!e) return json(res, 200, [{ status: "not_found", kind: null, storage_path: null, external_url: null, mime_type: null }]);
      const status = accessOf(e);
      return json(res, 200, [
        status === "ok"
          ? { status, kind: "storage", storage_path: `1-${e.episode_number}.mp4`, external_url: null, mime_type: "video/mp4" }
          : { status, kind: null, storage_path: null, external_url: null, mime_type: null },
      ]);
    }
    if (p === "/rest/v1/rpc/record_episode_view") {
      calls.record_episode_view++;
      return json(res, 200, `44444444-4444-4444-8444-00000000000${calls.record_episode_view % 10}`);
    }
    if (p === "/rest/v1/rpc/complete_episode_view") {
      calls.complete_episode_view++;
      return res.writeHead(204).end();
    }

    console.warn("[mock-supabase] unhandled", req.method, req.url);
    json(res, 404, { message: "not mocked" });
  })
  .listen(PORT, "127.0.0.1", () => console.log(`[mock-supabase] listening on ${BASE}`));
