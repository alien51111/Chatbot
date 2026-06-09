import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { TemplatesService } from './templates.service';
import { ApiAuth } from '../../../common/decorators/api-auth.decorator';
import { CurrentCompany } from '../../../common/decorators/current-company.decorator';
import { CurrentProfile } from '../../../common/decorators/current-profile.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { PERMISSIONS } from '../../../common/constants/permissions';
import { Profile } from '../../../common/types/profile.types';
import { CreateTemplateDto, UpdateTemplateDto } from './dto/template.dto';

@ApiTags('Templates')
@ApiAuth()
@Controller('templates')
export class TemplatesController {
  constructor(private readonly templatesService: TemplatesService) {}

  @Get()
  @Permissions(PERMISSIONS.TEMPLATES_READ)
  @ApiOperation({ summary: 'List canned replies and message templates' })
  list(@CurrentProfile() profile: Profile, @CurrentCompany() companyId?: string) {
    return this.templatesService.list(profile, companyId);
  }

  @Post()
  @Permissions(PERMISSIONS.TEMPLATES_WRITE)
  @ApiOperation({ summary: 'Create a canned reply template' })
  create(
    @CurrentProfile() profile: Profile,
    @Body() dto: CreateTemplateDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.templatesService.create(profile, dto, companyId);
  }

  @Patch(':id')
  @Permissions(PERMISSIONS.TEMPLATES_WRITE)
  @ApiOperation({ summary: 'Update a template' })
  update(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() dto: UpdateTemplateDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.templatesService.update(profile, id, dto, companyId);
  }
}
