import { BadRequestException, Controller, Get, Header, Param, ParseUUIDPipe, Query, Req, UseGuards } from '@nestjs/common';
import { DeliveryStatus } from '@prisma/client';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { ObservabilityService } from './observability.service';

const page = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
}).strict();
const deliveryPage = page.extend({ status: z.nativeEnum(DeliveryStatus).optional() });
const analyticsQuery = z.object({ days: z.coerce.number().int().min(1).max(30).default(7), projectId: z.string().uuid().optional() }).strict();
function parse<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, query: unknown): T {
  const result = schema.safeParse(query);
  if (!result.success) throw new BadRequestException('Invalid query parameters');
  return result.data;
}

@Controller()
@UseGuards(AuthGuard)
export class ObservabilityController {
  constructor(private readonly service: ObservabilityService) {}

  @Get('events')
  @Header('Cache-Control', 'no-store')
  events(@Req() req: AuthenticatedRequest, @Query() query: unknown) {
    const input = parse(page, query);
    return this.service.events(req.identity, input, input.projectId);
  }

  @Get('deliveries')
  @Header('Cache-Control', 'no-store')
  deliveries(@Req() req: AuthenticatedRequest, @Query() query: unknown) {
    const input = parse(deliveryPage, query);
    return this.service.deliveries(req.identity, input, input.projectId, input.status);
  }

  @Get('deliveries/:id')
  @Header('Cache-Control', 'no-store')
  delivery(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.delivery(req.identity, id);
  }

  @Get('analytics')
  @Header('Cache-Control', 'no-store')
  analytics(@Req() req: AuthenticatedRequest, @Query() query: unknown) {
    const input = parse(analyticsQuery, query);
    return this.service.analytics(req.identity, input.days, input.projectId);
  }
}
