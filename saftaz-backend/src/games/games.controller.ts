import { Controller, Get, Header, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ResponseMessage } from '../common/decorators/response-message.decorator';
import { GamesService } from './games.service';
import type { HeroRole } from './mlbb-heroes.data';

export class HeroQueryDto {
  @IsOptional() @IsIn(['Tank', 'Fighter', 'Assassin', 'Mage', 'Marksman', 'Support']) role?: HeroRole;
  @IsOptional() @IsString() @MaxLength(50) q?: string;
}

@ApiTags('games')
@Controller('games')
export class GamesController {
  constructor(private readonly games: GamesService) {}

  @Get()
  @ResponseMessage('Games retrieved')
  list() {
    return this.games.list();
  }

  @Get('mlbb/heroes')
  @Header('Cache-Control', 'public, max-age=3600')
  @ResponseMessage('MLBB heroes retrieved')
  heroes(@Query() q: HeroQueryDto) {
    return this.games.heroes(q);
  }
}
