import { Global, Module } from '@nestjs/common';
import { ChatGateway } from './chat.gateway';
import { SocketEventsService } from './socket-events.service';
import { CommonModule } from '../common/common.module';

@Global()
@Module({
  imports: [CommonModule],
  providers: [ChatGateway, SocketEventsService],
  exports: [SocketEventsService],
})
export class SocketModule {}
