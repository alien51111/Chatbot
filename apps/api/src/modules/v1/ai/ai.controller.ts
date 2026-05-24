import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AiService } from './ai.service';
import { ApiAuth } from '../../../common/decorators/api-auth.decorator';
import { CurrentCompany } from '../../../common/decorators/current-company.decorator';
import { CurrentProfile } from '../../../common/decorators/current-profile.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { PERMISSIONS } from '../../../common/constants/permissions';
import { Profile } from '../../../common/types/profile.types';
import { UpsertAiConfigDto } from './dto/ai.dto';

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
}
