import { verifyWalletProof } from './wallet-proof';

describe('Adena wallet proof', () => {
  // Independent vectors from Adena's sign-arbitrary.spec.ts (onbloc/adena-wallet#1004).
  const chain = 'gnoland-1';
  const origin = 'https://gno.land';
  const signer = 'g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5';
  const key = 'A+FhNtsXHjLfSJk1lB8FbiL4mGPjc50Kt81J7EKDnJ2y';
  const signature = '/MurcSWJpSzxdBDx+lwL4Ldo/n2J7NQ7vywYD1/qj7MSZ0Ms5QJ1E/xami0mU/EETYdC5BQDGJCUf/EhHJSAdw==';

  it.each([
    ['hello', signature],
    ['Sign in to Gnoland · 서명 · 🔑', 'qU9OIY0id/n22g621wUo3iyrrBtrgk28AGFii7jQrUU+/YwPWcajzX12ZuyL2CUmY62606/1cT7Gs4K+tnx/Ug=='],
    ['Sign in to <gno.land> & "Gnoland"\npath: C:\\gno\nnonce: 9UQVko4o', 'hcquZkFbTSN9W0whGiNUA5ZRBVbpkYa+BmEUN08dpvdo7atfbCagVaNCZvZ9595xmtuM3fCntIwg+aAGBvTXFw=='],
  ])('verifies the upstream signature over %j', (data, proof) => {
    expect(verifyWalletProof(chain, signer, origin, data, key, proof)).toBe(true);
  });

  it('binds the proof to the origin, wallet, chain and exact challenge', () => {
    expect(verifyWalletProof(chain, signer, 'https://other.example', 'hello', key, signature)).toBe(false);
    expect(verifyWalletProof(chain, 'g1vcq3xd966wryuk9pmgfy7r2c8r02sm957zv9en', origin, 'hello', key, signature)).toBe(false);
    expect(verifyWalletProof('onyx-1', signer, origin, 'hello', key, signature)).toBe(false);
    expect(verifyWalletProof(chain, signer, origin, 'changed', key, signature)).toBe(false);
  });
});
