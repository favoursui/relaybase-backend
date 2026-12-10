import { BeforeApplicationShutdown, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class AuthCleanupService implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger(AuthCleanupService.name);
  private timer?: ReturnType<typeof setTimeout>;
  private running?: Promise<void>;
  private stopping = false;

  constructor(private readonly db: PrismaService) {}

  onApplicationBootstrap() {
    this.schedule(60_000);
  }

  async beforeApplicationShutdown() {
    this.stopping = true;
    clearTimeout(this.timer);
    await this.running;
  }

  private schedule(delay: number) {
    if (this.stopping) return;
    this.timer = setTimeout(() => {
      this.running = this.purgeExpired().then(() => undefined).catch(() => {
        this.logger.warn('Expired authentication record cleanup failed');
      }).finally(() => {
        this.running = undefined;
        this.schedule(15 * 60_000);
      });
    }, delay);
    this.timer.unref();
  }

  async purgeExpired(now = new Date()) {
    const [challenges, sessions] = await this.db.$transaction([
      this.db.authChallenge.deleteMany({ where: { expiresAt: { lte: now } } }),
      this.db.authSession.deleteMany({ where: { expiresAt: { lte: now } } }),
    ]);
    return { challenges: challenges.count, sessions: sessions.count };
  }
}
