import { Global, Module } from '@nestjs/common';
import { MainLogController } from './main-log.controller';
import { MainLogService } from './main-log.service';

@Global()
@Module({
  controllers: [MainLogController],
  providers: [MainLogService],
  exports: [MainLogService],
})
export class MainLogModule {}
