import { getAppVersion, refreshAuthToken } from "./auth.ts";
import { persistRefreshToken } from "./env-store.ts";

const LOGICALS_URL = "https://account.protonvpn.com/api/vpn/logicals";

// Unknown query params are probably ignored without error, so compare the
// number of servers returned against the baseline instead of trusting the HTTP status.
const VARIANTS: Record<string, string> = {
  baseline: "",
  "EntryCountry+ExitCountry": "EntryCountry=FR&ExitCountry=FR",
  "entryCountry+exitCountry": "entryCountry=FR&exitCountry=FR",
  "EntryCountryCode+ExitCountryCode": "EntryCountryCode=FR&ExitCountryCode=FR",
  Country: "Country=FR",
  Tier: "Tier=2",
  WithEntriesForProtocols: "WithEntriesForProtocols=wireguard",
  "SecureCoreFilter=all": "SecureCoreFilter=all",
  "SecureCoreFilter=no": "SecureCoreFilter=no",
};

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

async function main(): Promise<void> {
  const uid = requireEnv("AUTH_PM_UID");
  const appVersion = await getAppVersion();
  const { authToken, refreshToken, sessionId } = await refreshAuthToken(appVersion, uid, requireEnv("REFRESH_TOKEN"));
  await persistRefreshToken(refreshToken);

  for (const [label, query] of Object.entries(VARIANTS)) {
    const url = query ? `${LOGICALS_URL}?${query}` : LOGICALS_URL;
    const res = await fetch(url, {
      headers: {
        "x-pm-appversion": appVersion,
        "x-pm-uid": uid,
        Accept: "application/vnd.protonmail.v1+json",
        Cookie: `AUTH-${uid}=${authToken}; Session-Id=${sessionId}`,
      },
    });
    const body = await res.text();
    let count = "?";
    try {
      count = String(
        (JSON.parse(body) as { LogicalServers?: unknown[] }).LogicalServers?.length ?? "no LogicalServers",
      );
    } catch {
      count = "not JSON";
    }
    console.log(`${label.padEnd(36)} HTTP ${res.status}  ${String(body.length).padStart(9)} bytes  servers: ${count}`);
  }
}

main().catch((err) => {
  console.error("Error:", err instanceof Error ? err.message : err);
  process.exit(1);
});
