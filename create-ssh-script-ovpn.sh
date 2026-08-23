#!/bin/sh
newIp="$1"
server="$2"
netShield="$3"
label="$4"
clientNum="${5:-1}"

case "$clientNum" in
1|2|3|4|5) ;;
*)
   echo "Invalid OpenVPN client number: $clientNum (expected 1-5)" >&2
   exit 1
   ;;
esac

echo "updating vpn client ip address ..." >ssh.sh
desc="ProtonVpn "$server
user=""
labelSuffix="+b"$label
netShieldSuffix="+f"$netShield

case "$netShield" in
0)
   echo "NetShield will not be activated"
   ;;
1)
   echo "Anti-malware filtering will be enabled"
   ;;
2)
   echo "Enable ad-blocking filtering"
   ;;
esac

echo "ssh ronan@192.168.50.1 -p 55555 << 'ENDSSH'" >ssh.sh
echo "echo current EntryIP:" >>ssh.sh
echo "nvram get vpn_client${clientNum}_addr" >>ssh.sh
echo "echo Current VPN EntryIP will be changed to $newIp" >>ssh.sh
echo "nvram set vpn_client${clientNum}_desc='$desc'" >>ssh.sh
echo "nvram set vpn_client${clientNum}_addr=$newIp" >>ssh.sh
echo 'export userInit=$(nvram get vpn_client'"$clientNum"'_username)' >>ssh.sh
echo 'export baseUser=$(echo $userInit | sed 's/+.*//')' >>ssh.sh
echo 'export newUser=$baseUser'$labelSuffix$netShieldSuffix >>ssh.sh
echo 'nvram set vpn_client'"$clientNum"'_username=$newUser' >>ssh.sh
echo "nvram commit" >>ssh.sh
echo "service restart_vpnclient${clientNum}" >>ssh.sh
echo "exit" >>ssh.sh
echo "ENDSSH" >>ssh.sh
chmod +x ssh.sh
sh ssh.sh
