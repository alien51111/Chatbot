import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

function queryBoolean(value: unknown): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return undefined;
}

export class ListConversationsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by trash state' })
  @IsOptional()
  @Transform(({ value }) => queryBoolean(value))
  inTrash?: boolean;

  @ApiPropertyOptional({ format: 'uuid', description: 'Filter by assigned agent' })
  @IsOptional()
  @IsUUID()
  assignedAgentId?: string;

  @ApiPropertyOptional({ description: 'Filter by conversation status' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Filter by channel' })
  @IsOptional()
  @IsString()
  channel?: string;

  @ApiPropertyOptional({ enum: ['support', 'ai'], description: 'Filter by conversation source' })
  @IsOptional()
  @IsIn(['support', 'ai'])
  source?: 'support' | 'ai';

  @ApiPropertyOptional({
    description: 'Include escalated AI conversations alongside support conversations',
  })
  @IsOptional()
  @Transform(({ value }) => queryBoolean(value))
  includeEscalated?: boolean;
}

export class EscalateConversationDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Support agent to assign. Omit to escalate unassigned (team queue).',
  })
  @IsOptional()
  @IsUUID()
  agentId?: string;
}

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

export class MarkQualificationDto {
  @ApiProperty({ enum: ['qualified', 'not_qualified'] })
  @IsIn(['qualified', 'not_qualified'])
  qualificationStatus!: 'qualified' | 'not_qualified';
}
