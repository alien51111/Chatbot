import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, IsUUID } from 'class-validator';

export class TransferConversationDto {
  @ApiProperty({ format: 'uuid', description: 'Target agent profile ID' })
  @IsUUID()
  agentId!: string;

  @ApiPropertyOptional({ description: 'Optional transfer note for audit trail' })
  @IsOptional()
  @IsString()
  note?: string;
}

export class SendMessageDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  text?: string;

  @ApiPropertyOptional({
    enum: ['text', 'image', 'audio', 'document', 'video', 'template'],
    default: 'text',
  })
  @IsOptional()
  @IsString()
  contentType?: string;

  @ApiPropertyOptional({ description: 'Media URL when sending non-text content' })
  @IsOptional()
  @IsString()
  mediaUrl?: string;

  @ApiPropertyOptional({ description: 'Send as internal note visible to admin/support only' })
  @IsOptional()
  @IsBoolean()
  internalOnly?: boolean;
}

export class UpdateConversationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  priority?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  tags?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  issueType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  activityStatus?: string;

  @ApiPropertyOptional()
  @IsOptional()
  inTrash?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  isEscalated?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  needsAiReview?: boolean;
}
