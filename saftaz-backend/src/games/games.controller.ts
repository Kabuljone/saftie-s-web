import { Controller, Get, Header, HttpCode, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { AuditService } from '../common/audit.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { WithMeta } from '../common/dto/pagination.dto';
import type { AuthUser } from '../common/types';
import { clientIp } from '../common/utils/request.util';
import { GamesService } from './games.service';
import { HERO_LANES, HERO_ROLES } from './mlbb/hero-mapping';
import type { HeroLane, HeroRole } from './mlbb/hero-mapping';
import { HeroImportService } from './mlbb/hero-import.service';

export class HeroQueryDto {
  @IsOptional() @IsIn(HERO_ROLES) role?: HeroRole;
  @IsOptional() @IsIn(HERO_LANES) lane?: HeroLane;
  @IsOptional() @IsString() @MaxLength(50) q?: string;
}

@ApiTags('games')
@Controller('games')
export class GamesController {
  constructor(
    private readonly games: GamesService,
    private readonly importer: HeroImportService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @ResponseMessage('Games retrieved')
  list() {
    return this.games.list();
  }

  @Get('mlbb/heroes')
  @Header('Cache-Control', 'public, max-age=3600')
  @ApiOperation({
    summary: 'All MLBB heroes with counters, counteredBy and synergy (Moonton data via Rone Arena API)',
    description: 'meta: { source, updatedAt, total }. Filters: role, lane, q.',
  })
  @ResponseMessage('MLBB heroes retrieved')
  async heroes(@Query() q: HeroQueryDto) {
    const { heroes, meta } = await this.games.heroes(q);
    return new WithMeta(heroes, meta);
  }

  @Post('mlbb/heroes/sync')
  @HttpCode(200)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Refresh the MLBB hero roster and relations now (ADMIN)' })
  @ResponseMessage('MLBB heroes synced')
  async sync(@CurrentUser() user: AuthUser, @Req() req: Request) {
    const res = await this.importer.sync();
    await this.audit.log({ actorId: user.id, action: 'mlbb.heroes.sync', entityType: 'mlbb_heroes', metadata: { heroes: res.heroes }, ip: clientIp(req) });
    return res;
  }
}
