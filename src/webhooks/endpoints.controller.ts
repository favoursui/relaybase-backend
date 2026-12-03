import { BadRequestException, Body, Controller, Delete, Get, Header, Param, ParseUUIDPipe, Put, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { EndpointsService } from './endpoints.service';
import { parseWebhookTarget } from './webhook-target';

const configureSchema = z.object({ url: z.string().max(2048) }).strict();

@Controller('projects/:projectId/monitors/:monitorId/webhook')
@UseGuards(AuthGuard)
export class EndpointsController {
  constructor(private readonly endpoints: EndpointsService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  get(@Req() req: AuthenticatedRequest, @Param('projectId', ParseUUIDPipe) projectId: string, @Param('monitorId', ParseUUIDPipe) monitorId: string) {
    return this.endpoints.get(req.identity, projectId, monitorId);
  }

  @Put()
  @Header('Cache-Control', 'no-store')
  configure(@Req() req: AuthenticatedRequest, @Param('projectId', ParseUUIDPipe) projectId: string, @Param('monitorId', ParseUUIDPipe) monitorId: string, @Body() body: unknown) {
    const result = configureSchema.safeParse(body);
    if (!result.success) throw new BadRequestException('Invalid webhook configuration');
    let url: string;
    try { url = parseWebhookTarget(result.data.url).toString(); }
    catch { throw new BadRequestException('Use a public HTTPS hostname on port 443'); }
    return this.endpoints.configure(req.identity, projectId, monitorId, url);
  }

  @Delete()
  @Header('Cache-Control', 'no-store')
  disable(@Req() req: AuthenticatedRequest, @Param('projectId', ParseUUIDPipe) projectId: string, @Param('monitorId', ParseUUIDPipe) monitorId: string) {
    return this.endpoints.disable(req.identity, projectId, monitorId);
  }
}
