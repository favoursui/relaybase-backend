import { createHash, createPublicKey, ECDH, verify } from 'node:crypto';
import { bech32 } from 'bech32';

export function isGnoAddress(address: string): boolean {
  try {
    const decoded = bech32.decode(address);
    return address === address.toLowerCase() && decoded.prefix === 'g'
      && bech32.fromWords(decoded.words).length === 20;
  } catch { return false; }
}

export function addressFromPublicKey(compressed: Buffer): string {
  const hash = createHash('ripemd160').update(createHash('sha256').update(compressed).digest()).digest();
  return bech32.encode('g', bech32.toWords(hash));
}

// Adena SignArbitrary uses a chain-bound ADR-036-style Amino document.
// Construct it entirely from server-owned values in canonical key order.
export function signBytes(chainId: string, address: string, origin: string, message: string): Buffer {
  const doc = JSON.stringify({
    account_number: '0',
    chain_id: chainId,
    fee: { amount: [], gas: '0' },
    memo: '',
    msgs: [{ type: 'sign/MsgSignData', value: { data: message, origin, purpose: 'auth/SignIn', signer: address } }],
    sequence: '0',
  });
  // tm2 uses Go JSON's HTML escaping when serializing the sign document.
  return Buffer.from(doc.replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026'), 'utf8');
}

export function verifyWalletProof(chainId: string, address: string, origin: string, message: string, publicKey: string, signature: string): boolean {
  try {
    const compressed = Buffer.from(publicKey, 'base64');
    const raw = Buffer.from(signature, 'base64');
    if (compressed.length !== 33 || ![2, 3].includes(compressed[0]) || raw.length !== 64) return false;
    if (compressed.toString('base64') !== publicKey || raw.toString('base64') !== signature) return false;
    if (addressFromPublicKey(compressed) !== address) return false;
    const uncompressed = ECDH.convertKey(compressed, 'secp256k1', undefined, undefined, 'uncompressed') as Buffer;
    const key = createPublicKey({
      key: { kty: 'EC', crv: 'secp256k1', x: uncompressed.subarray(1, 33).toString('base64url'), y: uncompressed.subarray(33).toString('base64url') },
      format: 'jwk',
    });
    return verify('sha256', signBytes(chainId, address, origin, message), { key, dsaEncoding: 'ieee-p1363' }, raw);
  } catch { return false; }
}
