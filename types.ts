export interface Location {
  Lat: number;
  Long: number;
}

export interface PhysicalServer {
  EntryIP: string;
  ExitIP: string;
  Domain: string;
  ID: string;
  Label: string;
  X25519PublicKey: string;
  Generation: number;
  Status: number;
  ServicesDown: number;
  ServicesDownReason: string | null;
}

// Shape of an entry in the ProtonVPN /vpn/logicals API response
// (see ProtonVPN/python-proton-vpn-api-core, proton/vpn/session/servers/types.py).
export interface LogicalServer {
  Name: string;
  EntryCountry: string;
  ExitCountry: string;
  Domain: string;
  Tier: number;
  Features: number;
  Region: string | null;
  City: string | null;
  Score: number;
  HostCountry: string | null;
  OrganizationID: string | null;
  VPNGatewayID: string | null;
  ID: string;
  Location: Location;
  Status: number;
  Servers: PhysicalServer[];
  Load: number;
}

// Entry of the ProtonVPN /vpn/countries API response, keyed by tier.
export interface CountriesByTier {
  MaxTier: number;
  CountryCodes: string[];
}

// Our own simplified shape, derived from a LogicalServer, used for display/connection.
export interface SelectableServer {
  city: string | null;
  load: number;
  name: string;
  entryIp: string;
  exitIp: string;
  label: string;
  key: string;
}

export type Protocol = "openvpn" | "wireguard";

export interface AuthTokens {
  authToken: string;
  refreshToken: string;
  sessionId: string;
}
