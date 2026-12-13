import { generateKeyPairSync, sign } from 'node:crypto';
import { addressFromPublicKey, signBytes } from './wallet-proof';

export function fixture() {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'secp256k1' });
  const jwk = publicKey.export({ format: 'jwk' });
  const y = Buffer.from(jwk.y!, 'base64url');
  const key = Buffer.concat([Buffer.from([2 + (y[31] & 1)]), Buffer.from(jwk.x!, 'base64url')]);
  const address = addressFromPublicKey(key);
  return {
    address, publicKey: key.toString('base64'),
    sign: (chain: string, message: string, origin: string) => sign('sha256', signBytes(chain, address, origin, message), {
      key: privateKey, dsaEncoding: 'ieee-p1363',
    }).toString('base64'),
  };
}
