import { BadRequestException, Controller, Get, Header, Param, ParseUUIDPipe, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { ProjectsService } from './projects.service';

const pageSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().uuid().optional(),
}).strict();

function parsePage(query: unknown) {
  const result = pageSchema.safeParse(query);
  if (!result.success) throw new BadRequestException('Invalid pagination');
  return result.data;
}

@Controller('projects')
@UseGuards(AuthGuard)
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Req() request: AuthenticatedRequest, @Query() query: unknown) {
    return this.projects.list(request.identity, parsePage(query));
  }

  @Get(':projectId')
  @Header('Cache-Control', 'no-store')
  get(@Req() request: AuthenticatedRequest, @Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.projects.get(request.identity, projectId);
  }

  @Get(':projectId/monitors')
  @Header('Cache-Control', 'no-store')
  listMonitors(@Req() request: AuthenticatedRequest, @Param('projectId', ParseUUIDPipe) projectId: string, @Query() query: unknown) {
    return this.projects.listMonitors(request.identity, projectId, parsePage(query));
  }

  @Get(':projectId/monitors/:monitorId')
  @Header('Cache-Control', 'no-store')
  getMonitor(@Req() request: AuthenticatedRequest, @Param('projectId', ParseUUIDPipe) projectId: string, @Param('monitorId', ParseUUIDPipe) monitorId: string) {
    return this.projects.getMonitor(request.identity, projectId, monitorId);
  }
}
