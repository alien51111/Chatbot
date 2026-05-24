import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsObject, IsOptional, IsString } from 'class-validator';
import { CHANNEL_TYPES } from '../../../../common/constants/platform';

export class ConnectChannelDto {
  @ApiProperty({ enum: Object.values(CHANNEL_TYPES) })
  @IsIn(Object.values(CHANNEL_TYPES))
  channel!: string;

  @ApiPropertyOptional({ description: 'Channel-specific credentials payload' })
  @IsOptional()
  @IsObject()
  credentials?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  displayName?: string;
}

export class UpdateChannelDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  displayName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;
}
