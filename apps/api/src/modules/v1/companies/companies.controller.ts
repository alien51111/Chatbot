import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CompaniesService } from './companies.service';
import { ApiAuth } from '../../../common/decorators/api-auth.decorator';
import { CurrentCompany } from '../../../common/decorators/current-company.decorator';
import { CurrentProfile } from '../../../common/decorators/current-profile.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { PERMISSIONS } from '../../../common/constants/permissions';
import { Profile } from '../../../common/types/profile.types';
import { CreateCompanyDto, UpdateCompanyDto } from './dto/company.dto';

@ApiTags('Companies')
@ApiAuth()
@Controller('companies')
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Get()
  @Permissions(PERMISSIONS.COMPANIES_READ)
  @ApiOperation({ summary: 'List companies for the current user' })
  list(@CurrentProfile() profile: Profile, @CurrentCompany() companyId?: string) {
    return this.companiesService.list(profile, companyId);
  }

  @Post()
  @Permissions(PERMISSIONS.COMPANIES_WRITE)
  @ApiOperation({ summary: 'Create a new company/workspace' })
  create(@CurrentProfile() profile: Profile, @Body() dto: CreateCompanyDto) {
    return this.companiesService.create(profile, dto);
  }

  @Get(':id')
  @Permissions(PERMISSIONS.COMPANIES_READ)
  @ApiOperation({ summary: 'Get company details' })
  get(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.companiesService.get(profile, id, companyId);
  }

  @Patch(':id')
  @Permissions(PERMISSIONS.COMPANIES_WRITE)
  @ApiOperation({ summary: 'Update company settings' })
  update(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() dto: UpdateCompanyDto,
    @Query('companyId') companyId?: string,
  ) {
    return this.companiesService.update(profile, id, dto, companyId);
  }
}
