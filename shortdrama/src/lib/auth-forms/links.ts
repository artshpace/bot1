export type AuthMode = "signin" | "signup" | "reset";

/** /login URL for a given mode, preserving the post-login target. */
export function authHref(mode: AuthMode, next: string): string {
  const params = new URLSearchParams();
  if (mode !== "signin") params.set("mode", mode);
  if (next) params.set("next", next);
  const qs = params.toString();
  return qs ? `/login?${qs}` : "/login";
}
