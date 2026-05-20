import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ConversationsService } from './conversations.service';
import { CurrentProfile } from '../common/decorators/current-profile.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ROLES } from '../common/constants/roles';
import { Profile } from '../common/types/profile.types';

@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @Get()
  list(@CurrentProfile() profile: Profile, @Query() query: Record<string, string>) {
    return this.conversationsService.listConversations(profile, query);
  }

  @Get(':id/messages')
  getMessages(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Query() query: Record<string, string>,
  ) {
    return this.conversationsService.getMessages(profile, id, query);
  }

  @Post(':id/messages')
  @Roles(ROLES.AGENT, ROLES.SUPPORT, ROLES.ADMIN)
  sendMessage(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() body: { text?: string; contentType?: string },
  ) {
    return this.conversationsService.sendMessage(profile, id, body);
  }

  @Patch(':id')
  @Roles(ROLES.AGENT, ROLES.ADMIN)
  update(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.conversationsService.updateConversation(profile, id, body);
  }

  @Post(':id/assign')
  @Roles(ROLES.ADMIN, ROLES.SUPERVISOR)
  assign(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body('agentId') agentId: string,
  ) {
    return this.conversationsService.assignConversation(profile, id, agentId);
  }
}
