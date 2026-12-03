import { Module } from '@nestjs/common';
import { IntegrationsModule } from '../integrations/integrations.module';
import { StatsSyncService } from './stats-sync.service';
import { StreamersController } from './streamers.controller';
import { StreamersService } from './streamers.service';

@Module({
  imports: [IntegrationsModule],
  controllers: [StreamersController],
  providers: [StreamersService, StatsSyncService],
  exports: [StreamersService],
})
export class StreamersModule {}
