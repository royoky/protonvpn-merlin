import * as readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const rl = readline.createInterface({ input, output });

export async function askCountry(availableCountries) {
  const answer =
    (await rl.question("Country to connect to? ")).trim().toUpperCase() || "FR";
  if (!availableCountries.includes(answer)) {
    throw new Error(
      `Country not available. Choose one of: ${availableCountries.join(", ")}`,
    );
  }
  return answer;
}

export async function askProtocol() {
  const answer =
    (
      await rl.question(
        "Which protocol: OpenVpn (1) or Wireguard (2) (default 2)? ",
      )
    ).trim() || "2";
  if (!["1", "2"].includes(answer)) {
    throw new Error("Enter 1 or 2");
  }
  return answer === "1" ? "openvpn" : "wireguard";
}

export async function askNetShield() {
  const answer =
    (await rl
      .question(
        "Enable ProtonVPN ad blocker (NetShield)?\nNo (0)\nAnti-malware filtering (1)\nAd-blocking filtering (2)\n(default 0): ",
      )
      .trim()) || "0";

  if (!["0", "1", "2"].includes(answer)) {
    throw new Error("Enter 0, 1 or 2");
  }
  return answer;
}

export function displayServers(servers) {
  console.log(`Here are the ${servers.length} servers, sorted by load ::`);
  servers.forEach((server, i) => {
    console.log(
      `Server ${i + 1} :: ${server.name} | Entry IP: (${server.entryIp}) | Exit IP: (${server.exitIp}) | ${server.load}% loaded | label: ${server.label} | city: ${server.city}`,
    );
  });
}

export async function askServerChoice(servers) {
  const answer = (
    await rl.question(
      `Which server do you want to connect to? (1-${servers.length}, default 1): `,
    )
  ).trim();
  const index = answer ? Number(answer) - 1 : 0;
  const server = servers[index];
  if (!Number.isInteger(index) || !server) {
    throw new Error(`Enter a number between 1 and ${servers.length}`);
  }
  return server;
}

export function closePrompts() {
  rl.close();
}
