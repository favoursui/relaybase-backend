import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { verifyWalletProof } from './wallet-proof';

export interface Identity { address: string; chainId: string }
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  constructor(private readonly db: PrismaService, private readonly config: ConfigService) {}

  async challenge(address: string) {
    const chainId = this.config.getOrThrow<string>('GNO_CHAIN_ID');
    const origin = this.config.getOrThrow<string>('AUTH_ORIGIN');
    const id = randomUUID();
    const expiresAt = new Date(Date.now() + 5 * 60_000);
    const message = [
      'Sign in to Relaybase', 'This signature does not send a transaction.',
      'Origin: ' + origin, 'Chain: ' + chainId, 'Wallet: ' + address,
      'Challenge: ' + id, 'Nonce: ' + randomBytes(32).toString('hex'),
      'Expires: ' + expiresAt.toISOString(),
    ].join(' | ');
    await this.db.authChallenge.create({ data: { id, address, chainId, message, expiresAt } });
    return { challengeId: id, chainId, message, expiresAt };
  }

  async authenticate(challengeId: string, publicKey: string, signature: string) {
    const challenge = await this.db.authChallenge.findUnique({ where: { id: challengeId } });
    const invalid = () => new UnauthorizedException('Invalid or expired wallet proof');
    if (!challenge || challenge.usedAt || challenge.expiresAt <= new Date()
      || challenge.chainId !== this.config.getOrThrow<string>('GNO_CHAIN_ID')
      || !verifyWalletProof(challenge.chainId, challenge.address, this.config.getOrThrow<string>('AUTH_ORIGIN'), challenge.message, publicKey, signature)) throw invalid();
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 60 * 60_000);
    await this.db.$transaction(async (tx) => {
      const consumed = await tx.authChallenge.updateMany({
        where: { id: challengeId, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (consumed.count !== 1) throw invalid();
      await tx.authSession.create({ data: {
        tokenHash: hashToken(token), address: challenge.address, chainId: challenge.chainId, expiresAt,
      } });
    });
    return { accessToken: token, tokenType: 'Bearer', expiresAt, address: challenge.address, chainId: challenge.chainId };
  }

  async identify(token: string): Promise<Identity> {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new UnauthorizedException();
    const session = await this.db.authSession.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!session || session.expiresAt <= new Date() || session.chainId !== this.config.getOrThrow<string>('GNO_CHAIN_ID')) {
      throw new UnauthorizedException();
    }
    return { address: session.address, chainId: session.chainId };
  }

  async revoke(token: string) {
    await this.db.authSession.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
}
