import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class BusinessHourDayDto {
  @ApiProperty({ minimum: 0, maximum: 6 })
  @IsNumber()
  @Min(0)
  @Max(6)
  day!: number;

  @ApiProperty()
  @IsBoolean()
  on!: boolean;

  @ApiProperty({ example: '09:00' })
  @IsString()
  start!: string;

  @ApiProperty({ example: '17:00' })
  @IsString()
  end!: string;
}

export class UpdateGeneralSettingsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  companyName?: string;

  @ApiPropertyOptional({ description: 'Logo URL or data URL' })
  @IsOptional()
  @IsString()
  logoUrl?: string;

  @ApiPropertyOptional({ example: 'Asia/Baghdad' })
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiPropertyOptional({ enum: ['en', 'ar'] })
  @IsOptional()
  @IsIn(['en', 'ar'])
  language?: string;

  @ApiPropertyOptional({ type: [BusinessHourDayDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BusinessHourDayDto)
  businessHours?: BusinessHourDayDto[];
}

export class UpdateNotificationPreferencesDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  emailLeads?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  emailEscalation?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  emailDailySummary?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  emailWeeklyDigest?: boolean;
}
