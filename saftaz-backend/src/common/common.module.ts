import { Global, Module } from '@nestjs/common';
import { AuditService } from './audit.service';
import { CryptoService } from './crypto.service';
import { StreamerContextService } from './streamer-context.service';

@Global()
@Module({
  providers: [AuditService, CryptoService, StreamerContextService],
  exports: [AuditService, CryptoService, StreamerContextService],
})
export class CommonModule {}
