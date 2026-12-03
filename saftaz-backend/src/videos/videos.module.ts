import { Module } from '@nestjs/common';
import { IntegrationsModule } from '../integrations/integrations.module';
import { VideoImportService } from './video-import.service';
import { VideosController } from './videos.controller';
import { VideosService } from './videos.service';

@Module({
  imports: [IntegrationsModule],
  controllers: [VideosController],
  providers: [VideosService, VideoImportService],
  exports: [VideoImportService],
})
export class VideosModule {}
