import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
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

export class AiBehaviorDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  tone?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  sources?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  escalate?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  history?: boolean;
}

export class UpdateAiSettingsDto {
  @ApiPropertyOptional({ description: 'Gemini API key (stored per workspace)' })
  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  apiKey?: string;

  @ApiPropertyOptional({ example: 'gemini-pro' })
  @IsOptional()
  @IsString()
  model?: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 1 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  temperature?: number;

  @ApiPropertyOptional({ minimum: 256, maximum: 8192 })
  @IsOptional()
  @IsNumber()
  @Min(256)
  @Max(8192)
  maxTokens?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({ type: AiBehaviorDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AiBehaviorDto)
  behavior?: AiBehaviorDto;
}
