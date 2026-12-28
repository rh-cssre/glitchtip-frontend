import createClient, {
  type ClientOptions,
  type Middleware,
} from "openapi-fetch";
import type { paths } from "../../api/api-schema";
import type { paths as allauthPaths } from "../../api/allauth-schema";
import { getCSRFToken } from "../shared.utils";

export {
  isNinjaErrorResponse,
  apiErrorMessage,
  getNinjaErrorResponse,
  handleError,
  ApiError,
  type NinjaErrorResponse,
} from "./api-errors";

const csrfMiddleware: Middleware = {
  async onRequest({ request }) {
    if (["DELETE", "POST", "PUT", "PATCH"].includes(request.method)) {
      request.headers.set("X-CSRFToken", getCSRFToken()!);
    }
    return request;
  },
};

/**
 * Where to send a user whose session ended while the app was open: the login
 * page, with the current page as `next` so logging in returns them to it, the
 * same as `loggedInGuard` does for a visitor who was never logged in.
 *
 * Already on a login page, the URL is kept as it is: wrapping it would make
 * the login page its own `next`, and logging in would leave the user on the
 * login form.
 */
export function expiredSessionLoginUrl(
  location: Pick<Location, "pathname" | "search" | "hash">,
): string {
  if (
    location.pathname === "/login" ||
    location.pathname.startsWith("/login/")
  ) {
    return location.pathname + location.search + location.hash;
  }
  const next = location.pathname + location.search + location.hash;
  if (next === "/") {
    return "/login";
  }
  return `/login?${new URLSearchParams({ next })}`;
}

const authErrorResponseMiddleware: Middleware = {
  async onResponse({ response, schemaPath }) {
    if (schemaPath === "/_allauth/browser/v1/auth/session") {
      return;
    }
    if (response.status === 401 || response.status === 403) {
      const body = await response
        .clone()
        .json()
        .catch(() => ({}));
      if (
        body?.detail === "Unauthorized" ||
        body?.detail === "Authentication credentials were not provided."
      ) {
        localStorage.setItem("isAuthenticated", "false");
        window.location.href = expiredSessionLoginUrl(window.location);
        return new Promise(() => {});
      }
    }
  },
};

const options: ClientOptions = {};
const baseElement = document.querySelector("base");
if (baseElement) {
  const baseHref = baseElement.href;
  if (baseHref !== "/") {
    options["baseUrl"] = baseHref;
  }
}
export type apiPaths = paths & allauthPaths;
export const client = createClient<apiPaths>(options);
client.use(csrfMiddleware);
client.use(authErrorResponseMiddleware);
