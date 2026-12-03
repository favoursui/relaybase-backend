import { BadRequestException, Body, Controller, Delete, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { ApiKeysService } from './api-keys.service';

const create = z.object({ name: z.string().trim().min(1).max(80), expiresInDays: z.number().int().min(1).max(90).default(30) }).strict();
const page = z.object({ cursor: z.string().uuid().optional(), limit: z.coerce.number().int().min(1).max(100).default(25) }).strict();

@Controller('projects/:projectId/api-keys')
@UseGuards(AuthGuard)
export class ApiKeysController {
  constructor(private readonly keys: ApiKeysService) {}

  @Post()
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  create(@Req() req: AuthenticatedRequest, @Param('projectId', ParseUUIDPipe) projectId: string, @Body() body: unknown) {
    const parsed = create.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid key configuration');
    return this.keys.create(req.identity, projectId, parsed.data.name, parsed.data.expiresInDays);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Req() req: AuthenticatedRequest, @Param('projectId', ParseUUIDPipe) projectId: string, @Query() query: unknown) {
    const parsed = page.safeParse(query);
    if (!parsed.success) throw new BadRequestException('Invalid pagination');
    return this.keys.list(req.identity, projectId, parsed.data.cursor, parsed.data.limit);
  }

  @Delete(':id')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  async revoke(@Req() req: AuthenticatedRequest, @Param('projectId', ParseUUIDPipe) projectId: string, @Param('id', ParseUUIDPipe) id: string) {
    await this.keys.revoke(req.identity, projectId, id);
  }
}
