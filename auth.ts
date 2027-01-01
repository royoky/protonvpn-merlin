import type { AuthTokens } from "./types.ts";

const APP_VERSION_MANIFEST_URL = "https://account.protonvpn.com/assets/yandex-browser-manifest.json";
const REFRESH_TOKEN_URL = "https://account.proton.me/api/auth/refresh";

// ============================================================================
// Cookie Parsing Types and Utilities
// ============================================================================

/**
 * Represents a parsed Set-Cookie header with name, value, and attributes.
 */
interface ParsedCookie {
  name: string;
  value: string;
  attributes: Record<string, string | undefined>;
}

/**
 * Parses a single Set-Cookie header string into a structured cookie object.
 * Handles the format: name=value; attr1=value1; attr2=value2; ...
 */
function parseSetCookie(header: string): ParsedCookie | null {
  const semicolonIndex = header.indexOf(";");
  const nameValuePart = semicolonIndex === -1 ? header : header.slice(0, semicolonIndex);

  const equalsIndex = nameValuePart.indexOf("=");
  if (equalsIndex === -1) {
    return null;
  }

  const name = nameValuePart.slice(0, equalsIndex);
  const value = nameValuePart.slice(equalsIndex + 1);

  // Parse attributes (everything after the first semicolon)
  const attributes: Record<string, string | undefined> = {};
  if (semicolonIndex !== -1) {
    const attributesString = header.slice(semicolonIndex + 1);
    const attributeParts = attributesString.split(";").map((s) => s.trim());

    for (const attr of attributeParts) {
      if (!attr) continue;
      const [key, ...valueParts] = attr.split("=");
      const attrName = key.trim().toLowerCase();
      const attrValue = valueParts.length > 0 ? valueParts.join("=") : undefined;
      attributes[attrName] = attrValue;
    }
  }

  return { name, value, attributes };
}

/**
 * Parses all Set-Cookie headers from a response header string.
 * Handles the case where multiple Set-Cookie headers are comma-separated.
 */
function parseSetCookieHeaders(setCookieHeader: string | null): ParsedCookie[] {
  if (!setCookieHeader) {
    return [];
  }

  return setCookieHeader
    .split(",")
    .map((s) => s.trim())
    .map(parseSetCookie)
    .filter((cookie): cookie is ParsedCookie => cookie !== null);
}

/**
 * Processes parsed cookies to create a map of cookie names to their latest non-deleted values.
 * When a cookie appears multiple times (e.g., AUTH-{uid} with "deleted" and then the real token),
 * only the last non-deleted value is kept.
 */
function buildCookieMap(cookies: ParsedCookie[]): Map<string, string> {
  const cookieMap = new Map<string, string>();

  for (const cookie of cookies) {
    // Skip cookies marked as deleted
    if (cookie.value === "deleted") {
      continue;
    }
    // Keep the last non-deleted value for each cookie name
    cookieMap.set(cookie.name, cookie.value);
  }

  return cookieMap;
}

// ============================================================================
// App Version
// ============================================================================

export async function getAppVersion(): Promise<string> {
  const res = await fetch(APP_VERSION_MANIFEST_URL);
  if (!res.ok) {
    throw new Error(`Could not fetch ProtonVPN app version: HTTP ${res.status}`);
  }
  const { version } = (await res.json()) as { version: string };
  return `web-vpn-settings@${version}`;
}

// ============================================================================
// Authentication Token Refresh
// ============================================================================

/**
 * Exchanges the long-lived REFRESH-{uid} cookie for a fresh auth token,
 * refresh token, and session id. Mirrors tn3w/ProtonVPN-IPs' refresh_auth_token,
 * which sends only the REFRESH-{uid} cookie (no Session-Id) on this call.
 */
export async function refreshAuthToken(appVersion: string, uid: string, refreshToken: string): Promise<AuthTokens> {
  const res = await fetch(REFRESH_TOKEN_URL, {
    method: "POST",
    headers: {
      "x-pm-appversion": appVersion,
      "x-pm-uid": uid,
      Cookie: `REFRESH-${uid}=${refreshToken}`,
    },
  });

  if (!res.ok) {
    throw new Error(`Token refresh failed: HTTP ${res.status} - ${await res.text()}`);
  }

  // Parse all Set-Cookie headers from the response
  const setCookieHeader = res.headers.get("set-cookie");
  const parsedCookies = parseSetCookieHeaders(setCookieHeader);

  if (parsedCookies.length === 0) {
    throw new Error("Refresh response did not contain any Set-Cookie headers");
  }

  // Build a map of cookie names to their latest non-deleted values
  const cookieMap = buildCookieMap(parsedCookies);

  // Extract required tokens
  const authToken = cookieMap.get(`AUTH-${uid}`);
  const newRefreshToken = cookieMap.get(`REFRESH-${uid}`);
  const sessionId = cookieMap.get("Session-Id");

  if (!authToken || !newRefreshToken || !sessionId) {
    throw new Error("Refresh response did not contain the expected tokens");
  }

  return { authToken, refreshToken: newRefreshToken, sessionId };
}
