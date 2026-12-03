import { isGnoAddress, signBytes, verifyWalletProof } from './wallet-proof';
import { fixture } from './wallet-fixture';

describe('Adena wallet proof', () => {
  it('matches the canonical Amino document', () => {
    expect(signBytes('gnoland-1', 'g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5', 'hello').toString()).toBe(
      '{"account_number":"0","chain_id":"gnoland-1","fee":{"amount":[],"gas":"0"},"memo":"","msgs":[{"type":"sign/MsgSignData","value":{"data":"aGVsbG8=","signer":"g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5"}}],"sequence":"0"}',
    );
  });
  it('binds the proof to the wallet, message and chain', () => {
    const wallet = fixture();
    const signature = wallet.sign('dev', 'login');
    expect(isGnoAddress(wallet.address)).toBe(true);
    expect(verifyWalletProof('dev', wallet.address, 'login', wallet.publicKey, signature)).toBe(true);
    expect(verifyWalletProof('other', wallet.address, 'login', wallet.publicKey, signature)).toBe(false);
    expect(verifyWalletProof('dev', wallet.address, 'different', wallet.publicKey, signature)).toBe(false);
    expect(verifyWalletProof('dev', fixture().address, 'login', wallet.publicKey, signature)).toBe(false);
  });
});
