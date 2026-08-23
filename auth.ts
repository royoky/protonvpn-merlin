import type { AuthTokens } from "./types.ts";

const APP_VERSION_MANIFEST_URL = "https://account.protonvpn.com/assets/yandex-browser-manifest.json";
const REFRESH_TOKEN_URL = "https://account.proton.me/api/auth/refresh";

export async function getAppVersion(): Promise<string> {
  const res = await fetch(APP_VERSION_MANIFEST_URL);
  if (!res.ok) {
    throw new Error(`Could not fetch ProtonVPN app version: HTTP ${res.status}`);
  }
  const { version } = (await res.json()) as { version: string };
  return `web-vpn-settings@${version}`;
}

// Proton's auth cookies are opaque strings - forward them verbatim.
// Do not URL-decode/encode or otherwise reinterpret them.
function extractCookieValue(setCookieHeader: string, cookieName: string): string | undefined {
  const marker = `${cookieName}=`;
  const start = setCookieHeader.indexOf(marker);
  if (start === -1) return undefined;
  const valueStart = start + marker.length;
  const end = setCookieHeader.indexOf(";", valueStart);
  return end === -1 ? setCookieHeader.slice(valueStart) : setCookieHeader.slice(valueStart, end);
}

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

  let authToken: string | undefined;
  let newRefreshToken: string | undefined;
  let sessionId: string | undefined;
  for (const header of res.headers.getSetCookie()) {
    authToken ??= extractCookieValue(header, `AUTH-${uid}`);
    newRefreshToken ??= extractCookieValue(header, `REFRESH-${uid}`);
    sessionId ??= extractCookieValue(header, "Session-Id");
  }

  if (!authToken || !newRefreshToken || !sessionId) {
    throw new Error("Refresh response did not contain the expected tokens");
  }

  return { authToken, refreshToken: newRefreshToken, sessionId };
}
