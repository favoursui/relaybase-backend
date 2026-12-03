import { BadRequestException, Controller, Get, Header, Headers, Query } from '@nestjs/common';
import { DeliveryStatus } from '@prisma/client';
import { z } from 'zod';
import { ObservabilityService } from '../observability/observability.service';
import { ApiKeysService } from './api-keys.service';

const page = z.object({ cursor: z.string().uuid().optional(), limit: z.coerce.number().int().min(1).max(100).default(25) }).strict();
const deliveryPage = page.extend({ status: z.nativeEnum(DeliveryStatus).optional() });

@Controller('machine')
export class MachineController {
  constructor(private readonly keys: ApiKeysService, private readonly data: ObservabilityService) {}

  @Get('events')
  @Header('Cache-Control', 'no-store')
  async events(@Headers('x-api-key') key: unknown, @Query() query: unknown) {
    const auth = await this.keys.authenticate(key);
    const parsed = page.safeParse(query);
    if (!parsed.success) throw new BadRequestException('Invalid pagination');
    return this.data.events(auth.identity, parsed.data, auth.projectId);
  }

  @Get('deliveries')
  @Header('Cache-Control', 'no-store')
  async deliveries(@Headers('x-api-key') key: unknown, @Query() query: unknown) {
    const auth = await this.keys.authenticate(key);
    const parsed = deliveryPage.safeParse(query);
    if (!parsed.success) throw new BadRequestException('Invalid pagination');
    return this.data.deliveries(auth.identity, parsed.data, auth.projectId, parsed.data.status);
  }
}
