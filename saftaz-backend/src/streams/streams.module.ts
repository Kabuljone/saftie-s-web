import { Module } from '@nestjs/common';
import { IntegrationsModule } from '../integrations/integrations.module';
import { StreamSyncService } from './stream-sync.service';
import { StreamsController } from './streams.controller';
import { StreamsService } from './streams.service';

@Module({
  imports: [IntegrationsModule],
  controllers: [StreamsController],
  providers: [StreamsService, StreamSyncService],
  exports: [StreamsService],
})
export class StreamsModule {}
