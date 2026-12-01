/** Route groups used by the proxy and navigation. */
export const ROUTES = {
  home: "/",
  catalog: "/catalog",
  search: "/search",
  favorites: "/favorites",
  history: "/history",
  profile: "/profile",
  login: "/login",
  admin: "/admin",
} as const;

const AUTH_REQUIRED_PREFIXES = [ROUTES.favorites, ROUTES.history, ROUTES.profile, ROUTES.admin];

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function requiresAuth(pathname: string): boolean {
  return AUTH_REQUIRED_PREFIXES.some((p) => matchesPrefix(pathname, p));
}

export function isAdminRoute(pathname: string): boolean {
  return matchesPrefix(pathname, ROUTES.admin);
}

/**
 * Only same-origin relative paths are accepted as post-login redirect targets
 * (prevents open redirects such as `?next=//evil.com`).
 */
export function safeRedirectPath(next: string | null | undefined, fallback: string = ROUTES.home): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return fallback;
  }
  return next;
}

export function loginUrl(next: string): string {
  return `${ROUTES.login}?next=${encodeURIComponent(next)}`;
}
