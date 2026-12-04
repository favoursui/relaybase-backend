import { ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import { Identity } from '../auth/auth.service';
import { PrismaService } from '../database/prisma.service';

const tokenHash = (value: string) => createHash('sha256').update(value).digest('hex');
const safe = { id: true, projectId: true, name: true, prefix: true, expiresAt: true, revokedAt: true, createdAt: true } satisfies Prisma.ProjectApiKeySelect;

@Injectable()
export class ApiKeysService {
  constructor(private readonly db: PrismaService, private readonly config: ConfigService) {}

  private async project(tx: Prisma.TransactionClient, identity: Identity, id: string) {
    const project = await tx.project.findFirst({ where: { id, chainId: identity.chainId, ownerAddress: identity.address,
      registryPath: this.config.get<string>('REGISTRY_PATH') ?? '', active: true }, select: { id: true } });
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async create(identity: Identity, projectId: string, name: string, days: number) {
    const token = 'rbk_' + randomBytes(32).toString('base64url');
    try {
      return await this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Project" WHERE "id" = ${projectId} FOR UPDATE`;
        await this.project(tx, identity, projectId);
        const count = await tx.projectApiKey.count({ where: { projectId, revokedAt: null, expiresAt: { gt: new Date() } } });
        if (count >= 10) throw new ConflictException('Project already has ten active keys');
        const key = await tx.projectApiKey.create({ data: {
          projectId, ownerAddress: identity.address, name, prefix: token.slice(0, 12),
          tokenHash: tokenHash(token), expiresAt: new Date(Date.now() + days * 86400000),
        }, select: safe });
        return { key, token };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') throw new ConflictException('Concurrent key creation; retry');
      throw error;
    }
  }

  async list(identity: Identity, projectId: string, cursor?: string, limit = 25) {
    await this.project(this.db, identity, projectId);
    const rows = await this.db.projectApiKey.findMany({
      where: { projectId, ownerAddress: identity.address, ...(cursor ? { id: { gt: cursor } } : {}) },
      select: safe, orderBy: { id: 'asc' }, take: limit + 1,
    });
    const items = rows.slice(0, limit);
    return { items, nextCursor: rows.length > limit ? items[items.length - 1].id : null };
  }

  async revoke(identity: Identity, projectId: string, id: string) {
    await this.project(this.db, identity, projectId);
    const result = await this.db.projectApiKey.updateMany({ where: { id, projectId, ownerAddress: identity.address, revokedAt: null }, data: { revokedAt: new Date() } });
    if (result.count === 0) {
      const existing = await this.db.projectApiKey.findFirst({ where: { id, projectId, ownerAddress: identity.address }, select: { id: true } });
      if (!existing) throw new NotFoundException('Key not found');
    }
  }

  async authenticate(token: unknown): Promise<{ identity: Identity; projectId: string }> {
    if (typeof token !== 'string' || !/^rbk_[A-Za-z0-9_-]{43}$/.test(token)) throw new UnauthorizedException();
    const key = await this.db.projectApiKey.findUnique({ where: { tokenHash: tokenHash(token) }, include: { project: true } });
    if (!key || key.revokedAt || key.expiresAt <= new Date() || !key.project.active
      || key.ownerAddress !== key.project.ownerAddress
      || key.project.chainId !== this.config.get<string>('GNO_CHAIN_ID')
      || key.project.registryPath !== this.config.get<string>('REGISTRY_PATH')) throw new UnauthorizedException();
    return { identity: { address: key.ownerAddress, chainId: key.project.chainId }, projectId: key.projectId };
  }
}
