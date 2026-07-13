import { getAppVersion, refreshAuthToken } from "./auth.js";
import { fetchLogicalServers, getAvailableCountries, getServersForCountry } from "./servers.js";
import { persistRefreshToken } from "./env-store.js";
import {
  askCountry,
  askProtocol,
  askNetShield,
  displayServers,
  askServerChoice,
  closePrompts,
} from "./prompts.js";
import { connect } from "./connect.js";

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}. See .env.example, then run with e.g. 'node --env-file=.env select-server.js'.`
    );
  }
  return value;
}

async function main() {
  const uid = requireEnv("AUTH_PM_UID");
  const refreshToken = requireEnv("REFRESH_TOKEN");

  const appVersion = await getAppVersion();
  const { authToken, refreshToken: rotatedRefreshToken, sessionId } = await refreshAuthToken(
    appVersion,
    uid,
    refreshToken
  );
  await persistRefreshToken(rotatedRefreshToken);
  console.log("Authentication successful");

  const servers = await fetchLogicalServers(appVersion, uid, authToken, sessionId);
  const countries = getAvailableCountries(servers);
  console.log("Available countries:", countries.join(", "));

  const country = await askCountry(countries);
  const protocol = await askProtocol();
  const netShield = protocol === "openvpn" ? await askNetShield() : "0";

  const countryServers = getServersForCountry(servers, country);
  if (countryServers.length === 0) {
    throw new Error(`No servers available for ${country}`);
  }

  displayServers(countryServers);
  const server = await askServerChoice(countryServers);
  closePrompts();

  console.log(`Connecting to ${server.name} (${server.entryIp}) via ${protocol}...`);
  const { stdout, stderr } = await connect(protocol, server, netShield);
  if (stdout) console.log(stdout);
  if (stderr) console.error(stderr);
}

main().catch((err) => {
  console.error("Error:", err.message);
  closePrompts();
  process.exit(1);
});
