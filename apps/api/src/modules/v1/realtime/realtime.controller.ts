import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../../common/decorators/roles.decorator';
import { REALTIME_EVENTS } from '../../../common/constants/platform';

@ApiTags('Realtime')
@Controller('realtime')
export class RealtimeController {
  @Public()
  @Get('events')
  @ApiOperation({
    summary: 'Socket.IO event contract reference',
    description:
      'Connect via Socket.IO with auth.token (Supabase JWT). Join rooms using conversation:join.',
  })
  events() {
    return {
      transport: 'socket.io',
      auth: { token: 'Supabase access token in handshake.auth.token' },
      clientEvents: [
        'conversation:join',
        'conversation:leave',
        'typing:start',
        'typing:stop',
      ],
      serverEvents: Object.values(REALTIME_EVENTS),
      rooms: {
        agent: 'agent:{agentId}',
        conversation: 'conversation:{conversationId}',
        company: 'company:{companyId}',
      },
    };
  }
}
