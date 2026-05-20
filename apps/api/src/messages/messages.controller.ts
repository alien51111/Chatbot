import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { MessagesService } from './messages.service';
import { CurrentProfile } from '../common/decorators/current-profile.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ROLES } from '../common/constants/roles';
import { Profile } from '../common/types/profile.types';

@Controller('messages')
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Get(':id')
  getOne(@CurrentProfile() profile: Profile, @Param('id') id: string) {
    return this.messagesService.getMessageById(profile, id);
  }

  @Post(':id/retry')
  @Roles(ROLES.AGENT, ROLES.SUPPORT, ROLES.ADMIN)
  retry(@CurrentProfile() profile: Profile, @Param('id') id: string) {
    return this.messagesService.retryFailedMessage(profile, id);
  }

  @Patch(':id')
  @Roles(ROLES.AGENT, ROLES.ADMIN)
  update(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() body: { metadata?: Record<string, unknown> },
  ) {
    return this.messagesService.updateMessage(profile, id, body);
  }
}
