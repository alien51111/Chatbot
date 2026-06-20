import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AiService } from './ai.service';
import { Throttle } from '../../../common/decorators/throttle.decorator';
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
} from './dto/ai.dto';

@ApiTags('AI')
@ApiAuth()
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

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

  @Post('knowledge/datasets/:id/duplicate')
  @Permissions(PERMISSIONS.AI_WRITE)
  @ApiOperation({ summary: 'Duplicate an AI knowledge dataset' })
  duplicateKnowledgeDataset(
    @CurrentProfile() profile: Profile,
    @Param('id') datasetId: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.aiService.duplicateKnowledgeDataset(profile, datasetId, companyId);
  }

  @Post('knowledge/preview')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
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
