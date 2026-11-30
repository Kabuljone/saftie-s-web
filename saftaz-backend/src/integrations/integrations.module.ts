import { Module } from '@nestjs/common';
import { R2StorageService } from './r2-storage.service';
import { TwitchClient } from './twitch.client';
import { UploadsController } from './uploads.controller';
import { YouTubeClient } from './youtube.client';

@Module({
  controllers: [UploadsController],
  providers: [YouTubeClient, TwitchClient, R2StorageService],
  exports: [YouTubeClient, TwitchClient, R2StorageService],
})
export class IntegrationsModule {}
