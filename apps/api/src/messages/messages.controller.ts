import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { MessagesService } from './messages.service';
import { ApiAuth } from '../common/decorators/api-auth.decorator';
import { CurrentProfile } from '../common/decorators/current-profile.decorator';
import { Permissions } from '../common/decorators/permissions.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PERMISSIONS } from '../common/constants/permissions';
import { ROLES } from '../common/constants/roles';
import { Profile } from '../common/types/profile.types';

@ApiTags('Messages')
@ApiAuth()
@Controller('messages')
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Get(':id')
  @Permissions(PERMISSIONS.MESSAGES_READ)
  @ApiOperation({ summary: 'Get a single message' })
  getOne(@CurrentProfile() profile: Profile, @Param('id') id: string) {
    return this.messagesService.getMessageById(profile, id);
  }

  @Post(':id/retry')
  @Roles(ROLES.SUPPORT_AGENT, ROLES.ADMIN)
  @Permissions(PERMISSIONS.MESSAGES_WRITE)
  @ApiOperation({ summary: 'Retry a failed outbound message' })
  retry(@CurrentProfile() profile: Profile, @Param('id') id: string) {
    return this.messagesService.retryFailedMessage(profile, id);
  }

  @Patch(':id')
  @Roles(ROLES.SUPPORT_AGENT, ROLES.ADMIN)
  @Permissions(PERMISSIONS.MESSAGES_WRITE)
  @ApiOperation({ summary: 'Update message metadata' })
  update(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() body: { metadata?: Record<string, unknown> },
  ) {
    return this.messagesService.updateMessage(profile, id, body);
  }
}
