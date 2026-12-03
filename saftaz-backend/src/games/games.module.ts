import { Module } from '@nestjs/common';
import { GamesController } from './games.controller';
import { GamesService } from './games.service';
import { HeroImportService } from './mlbb/hero-import.service';

@Module({ controllers: [GamesController], providers: [GamesService, HeroImportService], exports: [HeroImportService] })
export class GamesModule {}
