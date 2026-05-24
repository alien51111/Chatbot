import { Body, Controller, Delete, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AiService } from './ai.service';
import { ApiAuth } from '../../../common/decorators/api-auth.decorator';
import { CurrentCompany } from '../../../common/decorators/current-company.decorator';
import { CurrentProfile } from '../../../common/decorators/current-profile.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { PERMISSIONS } from '../../../common/constants/permissions';
import { Profile } from '../../../common/types/profile.types';
import {
  CreateKnowledgeDatasetDto,
  PreviewKnowledgeReplyDto,
  UpdateKnowledgeDatasetDto,
  UpsertAiConfigDto,
} from './dto/ai.dto';

@ApiTags('AI')
@ApiAuth()
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('config')
  @Permissions(PERMISSIONS.AI_READ)
  @ApiOperation({ summary: 'Get AI chatbot configuration for the company' })
  getConfig(@CurrentProfile() profile: Profile, @CurrentCompany() companyId?: string) {
    return this.aiService.getConfig(profile, companyId);
  }

  @Put('config')
  @Permissions(PERMISSIONS.AI_WRITE)
  @ApiOperation({ summary: 'Create or update AI chatbot configuration' })
  upsertConfig(
    @CurrentProfile() profile: Profile,
    @Body() dto: UpsertAiConfigDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.aiService.upsertConfig(profile, dto, companyId);
  }

  @Get('knowledge/datasets')
  @Permissions(PERMISSIONS.AI_READ)
  @ApiOperation({ summary: 'List AI knowledge datasets for the company' })
  listKnowledgeDatasets(@CurrentProfile() profile: Profile, @CurrentCompany() companyId?: string) {
    return this.aiService.listKnowledgeDatasets(profile, companyId);
  }

  @Get('knowledge/datasets/:id')
  @Permissions(PERMISSIONS.AI_READ)
  @ApiOperation({ summary: 'Get a single AI knowledge dataset' })
  getKnowledgeDataset(
    @CurrentProfile() profile: Profile,
    @Param('id') datasetId: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.aiService.getKnowledgeDataset(profile, datasetId, companyId);
  }

  @Post('knowledge/datasets')
  @Permissions(PERMISSIONS.AI_WRITE)
  @ApiOperation({ summary: 'Create an AI knowledge dataset' })
  createKnowledgeDataset(
    @CurrentProfile() profile: Profile,
    @Body() dto: CreateKnowledgeDatasetDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.aiService.createKnowledgeDataset(profile, dto, companyId);
  }

  @Patch('knowledge/datasets/:id')
  @Permissions(PERMISSIONS.AI_WRITE)
  @ApiOperation({ summary: 'Update an AI knowledge dataset' })
  updateKnowledgeDataset(
    @CurrentProfile() profile: Profile,
    @Param('id') datasetId: string,
    @Body() dto: UpdateKnowledgeDatasetDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.aiService.updateKnowledgeDataset(profile, datasetId, dto, companyId);
  }

  @Delete('knowledge/datasets/:id')
  @Permissions(PERMISSIONS.AI_WRITE)
  @ApiOperation({ summary: 'Delete an AI knowledge dataset' })
  deleteKnowledgeDataset(
    @CurrentProfile() profile: Profile,
    @Param('id') datasetId: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.aiService.deleteKnowledgeDataset(profile, datasetId, companyId);
  }

  @Post('knowledge/preview')
  @Permissions(PERMISSIONS.AI_READ)
  @ApiOperation({ summary: 'Preview an AI reply using the same engine as live channel responses' })
  previewKnowledgeReply(
    @CurrentProfile() profile: Profile,
    @Body() dto: PreviewKnowledgeReplyDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.aiService.previewKnowledgeReply(profile, dto, companyId);
  }
}
