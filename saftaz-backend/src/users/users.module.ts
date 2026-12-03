import { Module } from '@nestjs/common';
import { CommunityModule } from '../community/community.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({ imports: [CommunityModule], controllers: [UsersController], providers: [UsersService], exports: [UsersService] })
export class UsersModule {}
