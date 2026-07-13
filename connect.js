import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

function cleanServerName(name) {
  return name.replace("#", "");
}

export async function connect(protocol, server, netShield) {
  const name = cleanServerName(server.name);

  if (protocol === "openvpn") {
    return execFileAsync("./create-ssh-script-ovpn.sh", [
      server.entryIp,
      name,
      netShield,
      server.label,
    ]);
  }

  return execFileAsync("./create-ssh-script-wg.sh", [name, server.entryIp, server.key]);
}
