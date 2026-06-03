import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';

export const DASHBOARD_PERIODS = ['today', 'lastWeek', 'lastMonth', 'lastThreeMonths'] as const;
export type DashboardPeriodDto = (typeof DASHBOARD_PERIODS)[number];

export class DashboardMetricsQueryDto {
  @ApiPropertyOptional({ enum: DASHBOARD_PERIODS, default: 'today' })
  @IsOptional()
  @IsIn([...DASHBOARD_PERIODS])
  period?: DashboardPeriodDto;
}

export class ReportsSnapshotQueryDto {
  @ApiPropertyOptional({ example: '2026-01-03' })
  @IsOptional()
  @IsString()
  start?: string;

  @ApiPropertyOptional({ example: '2026-05-15' })
  @IsOptional()
  @IsString()
  end?: string;

  @ApiPropertyOptional({ example: 'All' })
  @IsOptional()
  @IsString()
  channel?: string;

  @ApiPropertyOptional({ example: 'All Roles' })
  @IsOptional()
  @IsString()
  role?: string;
}
