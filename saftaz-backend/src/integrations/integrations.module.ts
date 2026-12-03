import { Module } from '@nestjs/common';
import { KickClient } from './kick.client';
import { R2StorageService } from './r2-storage.service';
import { TwitchClient } from './twitch.client';
import { UploadsController } from './uploads.controller';
import { YouTubeClient } from './youtube.client';

@Module({
  controllers: [UploadsController],
  providers: [YouTubeClient, KickClient, TwitchClient, R2StorageService],
  exports: [YouTubeClient, KickClient, TwitchClient, R2StorageService],
})
export class IntegrationsModule {}
