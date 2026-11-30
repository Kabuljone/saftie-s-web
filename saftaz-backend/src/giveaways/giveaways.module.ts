import { Module } from '@nestjs/common';
import { CommunityModule } from '../community/community.module';
import { GiveawaysController } from './giveaways.controller';
import { GiveawaysService } from './giveaways.service';

@Module({ imports: [CommunityModule], controllers: [GiveawaysController], providers: [GiveawaysService] })
export class GiveawaysModule {}
