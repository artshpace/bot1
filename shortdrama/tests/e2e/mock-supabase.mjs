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

const calls = { record_episode_view: 0, complete_episode_view: 0, sign: 0, signup: 0, recover: 0 };

// --- Auth -------------------------------------------------------------------
const USERS = {
  "viewer@example.com": { id: "55555555-5555-4555-8555-000000000001", password: "correct-password", username: "Анна", blocked: false },
  "blocked@example.com": { id: "55555555-5555-4555-8555-000000000002", password: "correct-password", username: "Блок", blocked: true },
  "admin@example.com": { id: "55555555-5555-4555-8555-000000000003", password: "correct-password", username: "Админ", blocked: false, role: "admin" },
};
const userById = (id) => Object.entries(USERS).find(([, u]) => u.id === id);
const b64url = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
function makeJwt(id, email) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ sub: id, email, role: "authenticated", aud: "authenticated", exp, session_id: "s1" })}.c2ln`;
}
function userFromRequest(req) {
  const token = (req.headers.authorization ?? "").replace(/^Bearer /, "");
  const parts = token.split(".");
  if (parts.length !== 3 || parts[2] !== "c2ln") return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString());
    return payload.exp * 1000 > Date.now() && userById(payload.sub) ? payload : null;
  } catch {
    return null;
  }
}
const authUser = (id, email) => ({ id, email, aud: "authenticated", role: "authenticated", app_metadata: { provider: "email" }, user_metadata: {}, identities: [], created_at: "2026-01-01T00:00:00Z" });

// Per-user state for favourites and progress.
const state = { favorites: new Map(), progress: new Map() };

// Admin-side content (separate from the static public catalogue above).
const admin = { series: [], seriesGenres: [], episodes: [], sources: new Map(), uploads: new Map(), actions: [] };
const isAdmin = (claims) => claims.service === true || userById(claims.sub)?.[1].role === "admin";
const SERVICE_KEY = "sb_secret_e2e_e2e_e2e_e2e_e2e_e2e_e2e";
const eqParam = (url, key) => (url.searchParams.get(key) ?? "").replace(/^eq\./, "") || null;
let seq = 0;
const newId = (prefix) => `${prefix}-0000-4000-8000-${String(++seq).padStart(12, "0")}`;

async function adminRoutes(req, res, url, p, one, single) {
  const m = req.method;
  if (p === "/rest/v1/rpc/admin_dashboard_stats") {
    return json(res, 200, {
      users_total: 3, users_last_7d: 1, views_total: 120, views_last_7d: 30, completed_views: 60,
      series_total: admin.series.length, series_published: admin.series.filter((s) => s.is_published).length, episodes_total: admin.episodes.length,
      top_series: [{ id: SERIES_ID, title: "Невеста миллиардера", views_count: 100 }],
      top_episodes: [{ id: episodes[0].id, episode_number: 1, views_count: 50, series_id: SERIES_ID, series_title: "Невеста миллиардера", completed_views: 30 }],
    }), true;
  }
  if (p === "/rest/v1/rpc/admin_list_users") {
    const rows = Object.entries(USERS).map(([email, u]) => ({
      id: u.id, email, username: u.username, avatar_url: null, role: u.role ?? "user", is_blocked: u.blocked,
      created_at: "2026-01-01T00:00:00Z", episodes_watched: 2, total_count: Object.keys(USERS).length,
    }));
    return json(res, 200, rows), true;
  }
  if (p === "/rest/v1/rpc/admin_set_user_blocked" || p === "/rest/v1/rpc/admin_set_user_role" || p.startsWith("/rest/v1/rpc/admin_reorder")) {
    admin.actions.push({ rpc: p.split("/").pop(), body: await body(req) });
    return res.writeHead(204).end(), true;
  }
  if (p.startsWith("/auth/v1/admin/users/") && m === "PUT") {
    admin.actions.push({ authAdmin: p.split("/").pop(), body: await body(req) });
    return json(res, 200, authUser(p.split("/").pop(), "x@example.com")), true;
  }
  if (p === "/rest/v1/series") {
    if (m === "POST") {
      const row = { id: newId("66666666"), sort_order: 0, views_count: 0, episodes_count: 0, poster_url: null, published_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...(await body(req)) };
      admin.series.unshift(row);
      return json(res, 201, single ? { id: row.id } : [{ id: row.id }]), true;
    }
    const id = eqParam(url, "id");
    const slugFilter = eqParam(url, "slug");
    if (m === "PATCH") {
      Object.assign(admin.series.find((s) => s.id === id) ?? {}, await body(req));
      return res.writeHead(204).end(), true;
    }
    if (m === "DELETE") {
      // Mirror ON DELETE CASCADE: series → episodes → episode_sources, series_genres.
      admin.series = admin.series.filter((s) => s.id !== id);
      admin.episodes.filter((e) => e.series_id === id).forEach((e) => admin.sources.delete(e.id));
      admin.episodes = admin.episodes.filter((e) => e.series_id !== id);
      admin.seriesGenres = admin.seriesGenres.filter((g) => g.series_id !== id);
      return res.writeHead(204).end(), true;
    }
    if (id) return one(admin.series.find((s) => s.id === id) ?? null), true;
    if (slugFilter) return one(admin.series.find((s) => s.slug === slugFilter) ?? null), true;
    return json(res, 200, admin.series), true;
  }
  if (p === "/rest/v1/series_genres") {
    const sid = eqParam(url, "series_id");
    if (m === "POST") {
      const rows = [].concat(await body(req));
      admin.seriesGenres.push(...rows);
      return res.writeHead(201).end(), true;
    }
    if (m === "DELETE") {
      admin.seriesGenres = admin.seriesGenres.filter((r) => r.series_id !== sid);
      return res.writeHead(204).end(), true;
    }
    return json(res, 200, admin.seriesGenres.filter((r) => r.series_id === sid)), true;
  }
  if (p === "/rest/v1/episodes") {
    const id = eqParam(url, "id");
    const sid = eqParam(url, "series_id");
    if (m === "POST") {
      const row = { id: newId("77777777"), views_count: 0, thumbnail_url: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...(await body(req)) };
      admin.episodes.push(row);
      return json(res, 201, single ? { id: row.id } : [{ id: row.id }]), true;
    }
    if (m === "PATCH") {
      Object.assign(admin.episodes.find((e) => e.id === id) ?? {}, await body(req));
      return res.writeHead(204).end(), true;
    }
    if (m === "DELETE") {
      admin.episodes = admin.episodes.filter((e) => e.id !== id);
      return res.writeHead(204).end(), true;
    }
    if (id) {
      const e = admin.episodes.find((x) => x.id === id);
      if (!e) return false; // fall through to the public catalogue
      const s = admin.series.find((x) => x.id === e.series_id);
      return one({ ...e, series: s ? { id: s.id, title: s.title } : null }), true;
    }
    const list = admin.episodes
      .filter((e) => !sid || e.series_id === sid)
      .sort((a, b) => a.episode_number - b.episode_number)
      .map((e) => ({ ...e, episode_sources: admin.sources.get(e.id) ?? null }));
    if (!sid && (url.searchParams.get("select") ?? "").includes("episode_number") && !url.searchParams.get("order")) return false;
    if (single || url.searchParams.get("limit")) return one([...list].reverse()[0] ?? null), true;
    return json(res, 200, list), true;
  }
  if (p === "/rest/v1/episode_sources") {
    const eid = eqParam(url, "episode_id");
    if (m === "POST") {
      const row = await body(req);
      admin.sources.set(row.episode_id, row);
      return res.writeHead(201).end(), true;
    }
    if (m === "DELETE") {
      admin.sources.delete(eid);
      return res.writeHead(204).end(), true;
    }
    return one(admin.sources.get(eid) ?? null), true;
  }
  if (p.startsWith("/storage/v1/object/") && m === "POST" && !p.startsWith("/storage/v1/object/sign/") && !p.startsWith("/storage/v1/object/list/")) {
    const key = p.replace("/storage/v1/object/", "");
    let size = 0;
    const chunks = [];
    for await (const c of req) {
      size += c.length;
      chunks.push(c);
    }
    admin.uploads.set(decodeURIComponent(key), { size, type: req.headers["content-type"], data: Buffer.concat(chunks) });
    return json(res, 200, { Key: key }), true;
  }
  if (p.startsWith("/storage/v1/object/list/") && m === "POST") {
    const bucket = p.split("/").pop();
    const { prefix } = await body(req);
    const files = [...admin.uploads.keys()]
      .filter((k) => k.startsWith(`${bucket}/${prefix}/`))
      .map((k) => ({ name: k.slice(`${bucket}/${prefix}/`.length), id: k }));
    return json(res, 200, files), true;
  }
  if (p.startsWith("/storage/v1/object/") && m === "DELETE") {
    const bucket = p.split("/").pop();
    const { prefixes = [] } = await body(req);
    for (const prefix of prefixes) admin.uploads.delete(`${bucket}/${prefix}`);
    return json(res, 200, []), true;
  }
  return false;
}
const listOf = (map, uid) => (map.has(uid) ? map.get(uid) : map.set(uid, []).get(uid));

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
    if (p === "/__admin") {
      return json(res, 200, {
        series: admin.series, episodes: admin.episodes, seriesGenres: admin.seriesGenres,
        sources: Object.fromEntries(admin.sources), uploads: Object.fromEntries([...admin.uploads].map(([k, v]) => [k, { size: v.size, type: v.type }])), actions: admin.actions,
      });
    }
    if (p === "/__reset") {
      Object.keys(calls).forEach((k) => (calls[k] = 0));
      state.favorites.clear();
      state.progress.clear();
      Object.assign(admin, { series: [], seriesGenres: [], episodes: [], sources: new Map(), uploads: new Map(), actions: [] });
      return json(res, 200, calls);
    }

    if (p.startsWith("/storage/v1/object/public/")) {
      const uploaded = admin.uploads.get(decodeURIComponent(p.replace("/storage/v1/object/public/", "")));
      if (uploaded) {
        res.writeHead(200, { "content-type": uploaded.type });
        return res.end(uploaded.data);
      }
    }
    if (p.startsWith("/storage/v1/object/public/posters/")) return serveFile(req, res, path.join(MEDIA, "posters", path.basename(p)), "image/jpeg");
    if (p.startsWith("/storage/v1/object/sign/videos/") && req.method === "POST") {
      calls.sign++;
      const objectPath = p.replace("/storage/v1/object/sign/videos/", "");
      return json(res, 200, { signedURL: `/object/sign/videos/${objectPath}?token=test` });
    }
    if (p.startsWith("/storage/v1/object/sign/videos/")) return serveFile(req, res, path.join(MEDIA, "videos", path.basename(p)), "video/mp4");

    // ---- GoTrue
    if (p === "/auth/v1/token" && url.searchParams.get("grant_type") === "password") {
      const { email, password } = await body(req);
      const u = USERS[email];
      if (!u || u.password !== password) return json(res, 400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
      const access_token = makeJwt(u.id, email);
      return json(res, 200, { access_token, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "refresh", user: authUser(u.id, email) });
    }
    if (p === "/auth/v1/user") {
      const claims = userFromRequest(req);
      return claims ? json(res, 200, authUser(claims.sub, claims.email)) : json(res, 401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
    }
    if (p === "/auth/v1/logout") return res.writeHead(204).end();
    if (p === "/auth/v1/signup") {
      calls.signup++;
      const { email } = await body(req);
      return json(res, 200, authUser("55555555-5555-4555-8555-999999999999", email));
    }
    if (p === "/auth/v1/recover") {
      calls.recover++;
      return json(res, 200, {});
    }

    // ---- Per-user tables
    const me = userFromRequest(req) ?? ((req.headers.authorization ?? "") === `Bearer ${SERVICE_KEY}` ? { sub: "service", service: true } : null);
    if ((me && isAdmin(me)) || p.startsWith("/auth/v1/admin/")) {
      if (await adminRoutes(req, res, url, p, one, single)) return;
    }
    if (p === "/rest/v1/profiles") {
      const entry = me && userById(me.sub);
      const profile = entry && { id: me.sub, email: entry[0], username: entry[1].username, avatar_url: null, role: entry[1].role ?? "user", is_blocked: entry[1].blocked, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" };
      return one(profile ?? null);
    }
    if (p === "/rest/v1/user_wallets") return one(me ? { balance: 0 } : null);
    if (p === "/rest/v1/favorites") {
      if (!me) return json(res, 401, { message: "unauthorized" });
      const favs = listOf(state.favorites, me.sub);
      if (req.method === "POST") {
        const row = await body(req);
        if (!favs.includes(row.series_id)) favs.unshift(row.series_id);
        return res.writeHead(201).end();
      }
      if (req.method === "DELETE") {
        const sid = (url.searchParams.get("series_id") ?? "").slice(3);
        state.favorites.set(me.sub, favs.filter((x) => x !== sid));
        return res.writeHead(204).end();
      }
      if (url.searchParams.get("series_id")) return one(favs.includes(url.searchParams.get("series_id").slice(3)) ? { id: "f1" } : null);
      return json(res, 200, favs.map((sid) => ({ created_at: "2026-01-01T00:00:00Z", series: sid === SERIES_ID ? series : null })));
    }
    if (p === "/rest/v1/watch_progress") {
      if (!me) return json(res, 401, { message: "unauthorized" });
      const rows = listOf(state.progress, me.sub);
      if (req.method === "POST") {
        const row = await body(req);
        const next = rows.filter((r) => r.episode_id !== row.episode_id);
        next.unshift({ ...row, updated_at: new Date().toISOString() });
        state.progress.set(me.sub, next);
        return res.writeHead(201).end();
      }
      if (req.method === "DELETE") {
        state.progress.set(me.sub, []);
        return res.writeHead(204).end();
      }
      if (single || url.searchParams.get("limit")) return one(rows[0] ?? null);
      return json(res, 200, rows.map((r) => ({ episode_id: r.episode_id, updated_at: r.updated_at })));
    }
    if (p === "/rest/v1/rpc/get_continue_watching") {
      const rows = me ? listOf(state.progress, me.sub) : [];
      return json(res, 200, rows.slice(0, 1).map((r) => ({
        series_id: r.series_id, episode_id: r.episode_id,
        episode_number: episodes.find((e) => e.id === r.episode_id)?.episode_number ?? 1,
        position_seconds: r.position_seconds, completion_percent: r.completion_percent, is_completed: r.is_completed ?? false, updated_at: r.updated_at,
      })));
    }

    if (p === "/rest/v1/genres") return json(res, 200, [genre, { id: "11111111-1111-4111-8111-111111111112", name: "Мистика", slug: "mystic", sort_order: 6 }]);
    if (p === "/rest/v1/home_sections") return json(res, 200, [{ id: "h1", title: "Популярное", kind: "popular", genre_id: null, item_limit: 12, genres: null }]);
    if (p === "/rest/v1/series") {
      const slug = url.searchParams.get("slug");
      if (url.searchParams.get("id")) return json(res, 200, [series]);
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
