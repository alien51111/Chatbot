import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { NotesService } from './notes.service';
import { ApiAuth } from '../../../common/decorators/api-auth.decorator';
import { CurrentCompany } from '../../../common/decorators/current-company.decorator';
import { CurrentProfile } from '../../../common/decorators/current-profile.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { PERMISSIONS } from '../../../common/constants/permissions';
import { Profile } from '../../../common/types/profile.types';
import { CreateNoteDto } from './dto/note.dto';

@ApiTags('Notes')
@ApiAuth()
@Controller('notes')
export class NotesController {
  constructor(private readonly notesService: NotesService) {}

  @Get('conversation/:conversationId')
  @Permissions(PERMISSIONS.NOTES_READ)
  @ApiOperation({ summary: 'List internal notes for a conversation' })
  listForConversation(
    @CurrentProfile() profile: Profile,
    @Param('conversationId') conversationId: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.notesService.listForConversation(profile, conversationId, companyId);
  }

  @Post()
  @Permissions(PERMISSIONS.NOTES_WRITE)
  @ApiOperation({ summary: 'Create an internal note' })
  create(
    @CurrentProfile() profile: Profile,
    @Body() dto: CreateNoteDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.notesService.create(profile, dto, companyId);
  }

  @Get(':id')
  @Permissions(PERMISSIONS.NOTES_READ)
  @ApiOperation({ summary: 'Get an internal note' })
  get(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.notesService.get(profile, id, companyId);
  }
}
