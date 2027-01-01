import type { CountriesByTier, LogicalServer, PhysicalServer, SelectableServer } from "./types.ts";

const LOGICALS_URL = "https://account.protonvpn.com/api/vpn/logicals";
// Unlike /vpn/logicals, this one answers without authentication.
const COUNTRIES_URL = "https://api.protonvpn.ch/vpn/countries";

const PAID_TIER = 2;

// Bitmask values for the API's Features field (proton/vpn/session/servers/types.py
// in ProtonVPN/python-proton-vpn-api-core).
const ServerFeature = Object.freeze({
  SECURE_CORE: 1,
  TOR: 1 << 1,
  P2P: 1 << 2,
  STREAMING: 1 << 3,
  IPV6: 1 << 4,
});

function isEligible(server: LogicalServer): boolean {
  return (
    server.Status === 1 &&
    server.Tier === PAID_TIER &&
    (server.Features & ServerFeature.STREAMING) !== 0 &&
    (server.Features & (ServerFeature.SECURE_CORE | ServerFeature.TOR)) === 0
  );
}

// Prefer an enabled physical server over always assuming index 0 is up.
function pickPhysicalServer(server: LogicalServer): PhysicalServer {
  return server.Servers.find((physical) => physical.Status === 1) ?? server.Servers[0];
}

// Country codes reachable with the paid tier. The API returns a map keyed by tier;
// this is a superset of what isEligible() keeps, so a country may still have no usable server.
export async function fetchAvailableCountries(): Promise<string[]> {
  const res = await fetch(COUNTRIES_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch countries: HTTP ${res.status} - ${await res.text()}`);
  }

  const { Countries } = (await res.json()) as { Countries: Record<string, CountriesByTier> };
  const paidTier = Object.values(Countries).find((entry) => entry.MaxTier === PAID_TIER);
  if (!paidTier) {
    throw new Error(`No countries listed for tier ${PAID_TIER}`);
  }
  return [...paidTier.CountryCodes].sort((a, b) => a.localeCompare(b));
}

// Entry/Exit country filtering is done server-side (about 17 KB for one country instead of
// about 1.8 MB for the full list). The parameter names are case-sensitive and unknown ones are
// silently ignored, so getServersForCountry() still filters the result locally.
export async function fetchLogicalServers(
  appVersion: string,
  uid: string,
  authToken: string,
  sessionId: string,
  country: string,
): Promise<LogicalServer[]> {
  const query = new URLSearchParams({ EntryCountry: country, ExitCountry: country });
  const res = await fetch(`${LOGICALS_URL}?${query}`, {
    headers: {
      "x-pm-appversion": appVersion,
      "x-pm-uid": uid,
      "Authorization": `Bearer ${authToken}`,
      // Accept: "application/vnd.protonmail.v1+json",
      // Cookie: `AUTH-${uid}=${authToken}; Session-Id=${sessionId}`,
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch servers: HTTP ${res.status} - ${await res.text()}`);
  }

  const { LogicalServers } = (await res.json()) as {
    LogicalServers: LogicalServer[];
  };
  return LogicalServers;
}

export function getServersForCountry(servers: LogicalServer[], country: string): SelectableServer[] {
  return servers
    .filter((server) => isEligible(server) && server.EntryCountry === country && server.ExitCountry === country)
    .sort((a, b) => a.Load - b.Load)
    .map((server) => {
      const physical = pickPhysicalServer(server);
      return {
        city: server.City,
        load: server.Load,
        name: server.Name,
        entryIp: physical.EntryIP,
        exitIp: physical.ExitIP,
        label: physical.Label,
        key: physical.X25519PublicKey,
      };
    });
}
