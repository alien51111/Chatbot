import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';
import { ApiAuth } from '../../../common/decorators/api-auth.decorator';
import { CurrentCompany } from '../../../common/decorators/current-company.decorator';
import { CurrentProfile } from '../../../common/decorators/current-profile.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { PERMISSIONS } from '../../../common/constants/permissions';
import { Profile } from '../../../common/types/profile.types';
import {
  DashboardMetricsQueryDto,
  ReportsSnapshotQueryDto,
} from './dto/analytics.dto';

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

  @Get('dashboard')
  @Permissions(PERMISSIONS.ANALYTICS_READ)
  @ApiOperation({ summary: 'Get dashboard KPI metrics for a time period' })
  dashboard(
    @CurrentProfile() profile: Profile,
    @Query() query: DashboardMetricsQueryDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.analyticsService.getDashboardMetrics(
      profile,
      query.period ?? 'today',
      companyId,
    );
  }

  @Get('reports')
  @Permissions(PERMISSIONS.ANALYTICS_READ)
  @ApiOperation({ summary: 'Get filtered reports snapshot for the reports workspace' })
  reports(
    @CurrentProfile() profile: Profile,
    @Query() query: ReportsSnapshotQueryDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.analyticsService.getReportsSnapshot(
      profile,
      {
        start: query.start ?? '',
        end: query.end ?? '',
        channel: query.channel ?? 'All',
        role: query.role ?? 'All Roles',
      },
      companyId,
    );
  }
}
