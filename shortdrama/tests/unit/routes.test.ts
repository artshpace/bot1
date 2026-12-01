import { describe, expect, it } from "vitest";
import { isAdminRoute, loginUrl, requiresAuth, safeRedirectPath } from "@/lib/routes";

describe("requiresAuth", () => {
  it.each(["/profile", "/profile/settings", "/favorites", "/history", "/admin", "/admin/series/1"])(
    "protects %s",
    (path) => expect(requiresAuth(path)).toBe(true),
  );

  it.each(["/", "/catalog", "/series/abc", "/watch/abc", "/login", "/profiles", "/administrator"])(
    "keeps %s public",
    (path) => expect(requiresAuth(path)).toBe(false),
  );
});

describe("isAdminRoute", () => {
  it("matches only the admin segment", () => {
    expect(isAdminRoute("/admin")).toBe(true);
    expect(isAdminRoute("/admin/users")).toBe(true);
    expect(isAdminRoute("/adminx")).toBe(false);
  });
});

describe("safeRedirectPath", () => {
  it("accepts same-origin paths", () => {
    expect(safeRedirectPath("/series/abc?ep=2")).toBe("/series/abc?ep=2");
  });

  it.each([null, undefined, "", "https://evil.com", "//evil.com", "/\\evil.com", "javascript:alert(1)"])(
    "rejects %s",
    (value) => expect(safeRedirectPath(value)).toBe("/"),
  );
});

describe("loginUrl", () => {
  it("encodes the return path", () => {
    expect(loginUrl("/watch/1?t=5")).toBe("/login?next=%2Fwatch%2F1%3Ft%3D5");
  });
});
