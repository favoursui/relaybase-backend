import { isIP } from 'node:net';

// MVP only accepts DNS names over standard HTTPS. Never accept user-controlled ports.
export function parseWebhookTarget(value: string): URL {
  if (value.length > 2048) throw new Error('Invalid webhook URL');
  let url: URL;
  try { url = new URL(value); } catch { throw new Error('Invalid webhook URL'); }
  const host = url.hostname;
  if (url.protocol !== 'https:' || url.port || url.username || url.password || url.hash
    || isIP(host) || host.startsWith('[') || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(host)) {
    throw new Error('Use a public HTTPS hostname on port 443');
  }
  return url;
}

// Explicit IPv4-only policy. Refuse special-purpose and non-routable ranges.
// The connection must be pinned to a validated address and must not follow redirects.
export function isPublicIpv4(address: string): boolean {
  if (isIP(address) !== 4) return false;
  const [a, b, c] = address.split('.').map(Number);
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2))
    || (b === 88 && c === 99) || (b === 31 && c === 196)
    || (b === 52 && c === 193) || (b === 175 && c === 48))) return false;
  if (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  return true;
}
