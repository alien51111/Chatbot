import { Module } from '@nestjs/common';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { AiGenerationService } from './ai-generation.service';

@Module({
  controllers: [AiController],
  providers: [AiService, AiGenerationService],
  exports: [AiService, AiGenerationService],
})
export class AiModule {}
