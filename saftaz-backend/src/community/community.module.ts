import { Module } from '@nestjs/common';
import { LeaderboardModule } from '../leaderboard/leaderboard.module';
import { CommunityController } from './community.controller';
import { EarnService } from './earn.service';
import { PointsService } from './points.service';

@Module({
  imports: [LeaderboardModule],
  controllers: [CommunityController],
  providers: [PointsService, EarnService],
  exports: [PointsService],
})
export class CommunityModule {}
