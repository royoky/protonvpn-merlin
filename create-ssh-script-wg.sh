#!/bin/sh
server="$1"
endPoint="$2"
publicKey="$3"
clientNum="${4:-1}"

case "$clientNum" in
1|2|3|4|5) ;;
*)
   echo "Invalid WireGuard client number: $clientNum (expected 1-5)" >&2
   exit 1
   ;;
esac

echo "updating vpn client ip address ..." >ssh.sh
desc="ProtonVpn "$server
echo "ssh ronan@192.168.50.1 -p 55555 << 'ENDSSH'" >ssh.sh
echo "echo VPN endPoint will be changed to $endPoint" >>ssh.sh
echo "nvram set wgc${clientNum}_desc='$desc'" >>ssh.sh
echo "nvram set wgc${clientNum}_ep_addr=$endPoint" >>ssh.sh
echo "nvram set wgc${clientNum}_ppub=$publicKey" >>ssh.sh
echo "nvram set wgc${clientNum}_enable=1" >>ssh.sh
echo "nvram commit" >>ssh.sh
echo "service restart_wgc" >>ssh.sh
echo "exit" >>ssh.sh
echo "ENDSSH" >>ssh.sh
chmod +x ssh.sh
sh ssh.sh
