import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import { MEDIA_TYPES } from '../../../../common/constants/platform';

export class CreateUploadDto {
  @ApiProperty({ enum: Object.values(MEDIA_TYPES) })
  @IsIn(Object.values(MEDIA_TYPES))
  mediaType!: string;

  @ApiProperty()
  @IsString()
  fileName!: string;

  @ApiProperty()
  @IsString()
  mimeType!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  conversationId?: string;
}

export class CompleteUploadDto {
  @ApiProperty()
  @IsString()
  storagePath!: string;

  @ApiPropertyOptional()
  @IsOptional()
  sizeBytes?: number;
}
