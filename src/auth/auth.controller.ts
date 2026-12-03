import { BadRequestException, Body, Controller, Get, Header, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from './auth.guard';
import { AuthService } from './auth.service';
import { isGnoAddress } from './wallet-proof';

const challengeSchema = z.object({ address: z.string().max(90).refine(isGnoAddress) }).strict();
const proofSchema = z.object({
  challengeId: z.string().uuid(),
  publicKey: z.string().length(44),
  signature: z.string().length(88),
}).strict();

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('challenge')
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  challenge(@Body() input: unknown) {
    const result = challengeSchema.safeParse(input);
    if (!result.success) throw new BadRequestException('Invalid wallet address');
    return this.auth.challenge(result.data.address);
  }

  @Post('verify')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  verify(@Body() input: unknown) {
    const result = proofSchema.safeParse(input);
    if (!result.success) throw new BadRequestException('Invalid proof format');
    return this.auth.authenticate(result.data.challengeId, result.data.publicKey, result.data.signature);
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  @UseGuards(AuthGuard)
  me(@Req() request: AuthenticatedRequest) { return request.identity; }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  async logout(@Req() request: AuthenticatedRequest) { await this.auth.revoke(request.accessToken); }
}
