import { getAppVersion, refreshAuthToken } from "./auth.ts";
import { connect } from "./connect.ts";
import { persistRefreshToken } from "./env-store.ts";
import {
  askClientNumber,
  askCountry,
  askNetShield,
  askProtocol,
  askServerChoice,
  closePrompts,
  displayServers,
} from "./prompts.ts";
import { fetchAvailableCountries, fetchLogicalServers, getServersForCountry } from "./servers.ts";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}. See .env.example, then run with e.g. 'node --env-file=.env select-server.ts'.`,
    );
  }
  return value;
}

async function main(): Promise<void> {
  const uid = requireEnv("AUTH_PM_UID");
  const refreshToken = requireEnv("REFRESH_TOKEN");

  const countries = await fetchAvailableCountries();
  console.log("Available countries:", countries.join(", "));

  const country = await askCountry(countries);
  const protocol = await askProtocol();
  const clientNumber = await askClientNumber();
  const netShield = protocol === "openvpn" ? await askNetShield() : "0";

  const appVersion = await getAppVersion();
  const {
    authToken,
    refreshToken: rotatedRefreshToken,
    sessionId,
  } = await refreshAuthToken(appVersion, uid, refreshToken);
  await persistRefreshToken(rotatedRefreshToken);
  console.log("Authentication successful");

  /* const authToken = requireEnv("AUTH_TOKEN");
  const sessionId = requireEnv("SESSION_ID"); */
  const servers = await fetchLogicalServers(appVersion, uid, authToken, sessionId, country);
  const countryServers = getServersForCountry(servers, country);
  if (countryServers.length === 0) {
    throw new Error(`No servers available for ${country}`);
  }

  displayServers(countryServers);
  const server = await askServerChoice(countryServers);
  closePrompts();

  console.log(`Connecting to ${server.name} (${server.entryIp}) via ${protocol}...`);
  const { stdout, stderr } = await connect(protocol, server, netShield, clientNumber);
  if (stdout) console.log(stdout);
  if (stderr) console.error(stderr);
}

main().catch((err) => {
  console.error("Error:", err instanceof Error ? err.message : err);
  closePrompts();
  process.exit(1);
});
