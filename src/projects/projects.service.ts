import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Identity } from '../auth/auth.service';
import { PrismaService } from '../database/prisma.service';

const projectSelect = {
  id: true, chainId: true, registryPath: true, onchainId: true,
  ownerAddress: true, name: true, active: true, createdAt: true, updatedAt: true,
  _count: { select: { monitors: true } },
} satisfies Prisma.ProjectSelect;

const monitorSelect = {
  id: true, projectId: true, onchainId: true, realmPath: true,
  eventType: true, version: true, status: true, createdAt: true, updatedAt: true,
} satisfies Prisma.MonitorSelect;

export interface Page { limit: number; cursor?: string }

@Injectable()
export class ProjectsService {
  constructor(private readonly db: PrismaService) {}

  private scope(identity: Identity): Prisma.ProjectWhereInput {
    return { chainId: identity.chainId, ownerAddress: identity.address };
  }

  async list(identity: Identity, page: Page) {
    const rows = await this.db.project.findMany({
      where: { ...this.scope(identity), ...(page.cursor ? { id: { gt: page.cursor } } : {}) },
      orderBy: { id: 'asc' }, take: page.limit + 1, select: projectSelect,
    });
    return this.paginate(rows, page.limit);
  }

  async get(identity: Identity, projectId: string) {
    const project = await this.db.project.findFirst({
      where: { id: projectId, ...this.scope(identity) }, select: projectSelect,
    });
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async listMonitors(identity: Identity, projectId: string, page: Page) {
    return this.db.$transaction(async (tx) => {
      const project = await tx.project.findFirst({
        where: { id: projectId, ...this.scope(identity) }, select: { id: true },
      });
      if (!project) throw new NotFoundException('Project not found');
      const rows = await tx.monitor.findMany({
        where: { projectId, project: this.scope(identity), ...(page.cursor ? { id: { gt: page.cursor } } : {}) },
        orderBy: { id: 'asc' }, take: page.limit + 1, select: monitorSelect,
      });
      return this.paginate(rows, page.limit);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }

  async getMonitor(identity: Identity, projectId: string, monitorId: string) {
    const monitor = await this.db.monitor.findFirst({
      where: { id: monitorId, projectId, project: this.scope(identity) }, select: monitorSelect,
    });
    if (!monitor) throw new NotFoundException('Monitor not found');
    return monitor;
  }

  private paginate<T extends { id: string }>(rows: T[], limit: number) {
    const items = rows.slice(0, limit);
    return { items, nextCursor: rows.length > limit ? items[items.length - 1].id : null };
  }
}
