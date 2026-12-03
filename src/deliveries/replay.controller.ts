import { BadRequestException, Controller, Header, Headers, HttpCode, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { ReplayService } from './replay.service';

@Controller('deliveries')
@UseGuards(AuthGuard)
export class ReplayController {
  constructor(private readonly service: ReplayService) {}

  @Post(':id/replay')
  @HttpCode(202)
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  replay(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Headers('idempotency-key') key: unknown) {
    const parsed = z.string().uuid().safeParse(key);
    if (!parsed.success) throw new BadRequestException('Provide a UUID Idempotency-Key header');
    return this.service.replay(req.identity, id, parsed.data.toLowerCase());
  }
}
