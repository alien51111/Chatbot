import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';
import { ApiAuth } from '../../../common/decorators/api-auth.decorator';
import { CurrentCompany } from '../../../common/decorators/current-company.decorator';
import { CurrentProfile } from '../../../common/decorators/current-profile.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { PERMISSIONS } from '../../../common/constants/permissions';
import { Profile } from '../../../common/types/profile.types';

@ApiTags('Analytics')
@ApiAuth()
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('overview')
  @Permissions(PERMISSIONS.ANALYTICS_READ)
  @ApiOperation({ summary: 'Get high-level platform metrics' })
  overview(@CurrentProfile() profile: Profile, @CurrentCompany() companyId?: string) {
    return this.analyticsService.overview(profile, companyId);
  }

  @Get('conversations')
  @Permissions(PERMISSIONS.ANALYTICS_READ)
  @ApiOperation({ summary: 'Get conversation analytics breakdown' })
  conversations(@CurrentProfile() profile: Profile, @CurrentCompany() companyId?: string) {
    return this.analyticsService.conversationsReport(profile, companyId);
  }
}
