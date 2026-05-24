import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString } from 'class-validator';

export class SaveIntegrationDto {
  @ApiProperty({ description: 'Channel-specific credential fields' })
  @IsObject()
  credentials!: Record<string, string>;
}

export class WhatsAppCredentialsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phoneNumberId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  accessToken?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  webhookVerifyToken?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  businessAccountId?: string;
}
