import { describe, it, expect } from "vitest";
import { expiredSessionLoginUrl } from "./api";

/**
 * A session can expire while `localStorage` still says the user is logged in,
 * so `loggedInGuard` lets the page load and the first API call is what finds
 * out. The page they opened, typically a link from an alert email, survives
 * only in the `next` this URL carries: the guard adds none for `/`.
 */
describe("expiredSessionLoginUrl", () => {
  const nextOf = (url: string) =>
    new URL(url, "https://glitchtip.test").searchParams.get("next");

  it("returns the user to the page they were on", () => {
    const url = expiredSessionLoginUrl({
      pathname: "/my-org/issues/123",
      search: "",
      hash: "",
    });
    expect(new URL(url, "https://glitchtip.test").pathname).toBe("/login");
    expect(nextOf(url)).toBe("/my-org/issues/123");
  });

  it("keeps the query string and fragment of that page", () => {
    const url = expiredSessionLoginUrl({
      pathname: "/my-org/issues",
      search: "?query=is:unresolved&environment=prod",
      hash: "#top",
    });
    expect(nextOf(url)).toBe(
      "/my-org/issues?query=is:unresolved&environment=prod#top",
    );
  });

  it("adds no next from the home page, like loggedInGuard", () => {
    expect(
      expiredSessionLoginUrl({ pathname: "/", search: "", hash: "" }),
    ).toBe("/login");
  });

  it("never makes a login page its own next", () => {
    for (const [pathname, search] of [
      ["/login", ""],
      ["/login", "?next=%2Fmy-org%2Fissues%2F123"],
      ["/login/my-org", ""],
    ]) {
      expect(expiredSessionLoginUrl({ pathname, search, hash: "" })).toBe(
        pathname + search,
      );
    }
  });
});
