import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { Protocol, SelectableServer } from "./types.ts";

const execFileAsync = promisify(execFile);

function cleanServerName(name: string): string {
  return name.replace("#", "");
}

export async function connect(protocol: Protocol, server: SelectableServer, netShield: string, clientNumber: string) {
  const name = cleanServerName(server.name);

  if (protocol === "openvpn") {
    return execFileAsync("./create-ssh-script-ovpn.sh", [server.entryIp, name, netShield, server.label, clientNumber]);
  }

  return execFileAsync("./create-ssh-script-wg.sh", [name, server.entryIp, server.key, clientNumber]);
}
