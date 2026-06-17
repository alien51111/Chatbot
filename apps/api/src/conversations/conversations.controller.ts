import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ConversationsService } from './conversations.service';
import { ApiAuth } from '../common/decorators/api-auth.decorator';
import { CurrentProfile } from '../common/decorators/current-profile.decorator';
import { Permissions } from '../common/decorators/permissions.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PERMISSIONS } from '../common/constants/permissions';
import { ROLES } from '../common/constants/roles';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { Profile } from '../common/types/profile.types';
import {
  ListConversationsQueryDto,
  SendMessageDto,
  EscalateConversationDto,
  TransferConversationDto,
  UpdateConversationDto,
  MarkQualificationDto,
} from './dto/conversation.dto';

@ApiTags('Conversations')
@ApiAuth()
@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @Get()
  @Permissions(PERMISSIONS.CONVERSATIONS_READ)
  @ApiOperation({ summary: 'List inbox conversations' })
  list(@CurrentProfile() profile: Profile, @Query() query: ListConversationsQueryDto) {
    return this.conversationsService.listConversations(profile, query);
  }

  @Post('trash/empty')
  @Roles(ROLES.ADMIN)
  @Permissions(PERMISSIONS.CONVERSATIONS_WRITE)
  @ApiOperation({ summary: 'Permanently delete all conversations in trash (admin only)' })
  emptyTrash(@CurrentProfile() profile: Profile) {
    return this.conversationsService.emptyTrash(profile);
  }

  @Get(':id/messages')
  @Permissions(PERMISSIONS.MESSAGES_READ)
  @ApiOperation({ summary: 'List messages in a conversation' })
  getMessages(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.conversationsService.getMessages(
      profile,
      id,
      query as Record<string, string>,
    );
  }

  @Post(':id/messages')
  @Roles(ROLES.SUPPORT_AGENT, ROLES.ADMIN)
  @Permissions(PERMISSIONS.MESSAGES_WRITE)
  @ApiOperation({ summary: 'Send an outbound message' })
  sendMessage(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() body: SendMessageDto,
  ) {
    return this.conversationsService.sendMessage(profile, id, body);
  }

  @Patch(':id')
  @Roles(ROLES.SUPPORT_AGENT, ROLES.ADMIN)
  @Permissions(PERMISSIONS.CONVERSATIONS_WRITE)
  @ApiOperation({ summary: 'Update conversation metadata' })
  update(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() body: UpdateConversationDto,
  ) {
    return this.conversationsService.updateConversation(
      profile,
      id,
      body as Record<string, unknown>,
    );
  }

  @Post(':id/assign')
  @Roles(ROLES.ADMIN)
  @Permissions(PERMISSIONS.CONVERSATIONS_ASSIGN)
  @ApiOperation({ summary: 'Assign conversation to a team member (admin only)' })
  assign(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body('agentId') agentId: string,
  ) {
    return this.conversationsService.assignConversation(profile, id, agentId);
  }

  @Post(':id/unassign')
  @Roles(ROLES.ADMIN)
  @Permissions(PERMISSIONS.CONVERSATIONS_ASSIGN)
  @ApiOperation({ summary: 'Clear conversation assignment (admin only)' })
  unassign(@CurrentProfile() profile: Profile, @Param('id') id: string) {
    return this.conversationsService.unassignConversation(profile, id);
  }

  @Post(':id/close')
  @Roles(ROLES.SUPPORT_AGENT, ROLES.ADMIN)
  @Permissions(PERMISSIONS.CONVERSATIONS_WRITE)
  @ApiOperation({ summary: 'Close a conversation' })
  close(@CurrentProfile() profile: Profile, @Param('id') id: string) {
    return this.conversationsService.closeConversation(profile, id);
  }

  @Post(':id/reopen')
  @Roles(ROLES.SUPPORT_AGENT, ROLES.ADMIN)
  @Permissions(PERMISSIONS.CONVERSATIONS_WRITE)
  @ApiOperation({ summary: 'Reopen a closed conversation' })
  reopen(@CurrentProfile() profile: Profile, @Param('id') id: string) {
    return this.conversationsService.reopenConversation(profile, id);
  }

  @Post(':id/archive')
  @Roles(ROLES.SUPPORT_AGENT, ROLES.ADMIN)
  @Permissions(PERMISSIONS.CONVERSATIONS_WRITE)
  @ApiOperation({ summary: 'Archive a conversation' })
  archive(@CurrentProfile() profile: Profile, @Param('id') id: string) {
    return this.conversationsService.archiveConversation(profile, id);
  }

  @Post(':id/escalate')
  @Roles(ROLES.SUPPORT_AGENT, ROLES.ADMIN)
  @Permissions(PERMISSIONS.CONVERSATIONS_WRITE)
  @ApiOperation({ summary: 'Escalate AI conversation to customer support' })
  escalate(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() body: EscalateConversationDto,
  ) {
    return this.conversationsService.escalateFromAiReview(profile, id, body.agentId);
  }

  @Post(':id/transfer')
  @Roles(ROLES.ADMIN)
  @Permissions(PERMISSIONS.CONVERSATIONS_TRANSFER)
  @ApiOperation({ summary: 'Transfer conversation to another support agent (admin only)' })
  transfer(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() body: TransferConversationDto,
  ) {
    return this.conversationsService.transferConversation(
      profile,
      id,
      body.agentId,
      body.note,
    );
  }

  @Post(':id/qualification')
  @Permissions(PERMISSIONS.CONVERSATIONS_WRITE)
  @ApiOperation({ summary: 'Mark conversation client as qualified or not qualified' })
  markQualification(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() body: MarkQualificationDto,
  ) {
    return this.conversationsService.markQualification(profile, id, body.qualificationStatus);
  }
}
