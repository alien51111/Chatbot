import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

const KNOWLEDGE_CONTENT_TYPES = ['FAQ', 'Company Profile', 'Workflow', 'Other'] as const;
const KNOWLEDGE_DATA_FORMATS = ['JSON', 'Plain Text', 'Structured Form', 'Free Text'] as const;

export class KnowledgeUploadedFileDto {
  @ApiProperty()
  @IsString()
  id!: string;

  @ApiProperty()
  @IsString()
  name!: string;

  @ApiProperty()
  @IsNumber()
  sizeBytes!: number;

  @ApiProperty()
  @IsString()
  mimeType!: string;

  @ApiProperty()
  @IsString()
  excerpt!: string;

  @ApiProperty()
  @IsString()
  uploadedAt!: string;
}

export class CreateKnowledgeDatasetDto {
  @ApiProperty()
  @IsString()
  name!: string;

  @ApiProperty({ enum: KNOWLEDGE_CONTENT_TYPES })
  @IsIn([...KNOWLEDGE_CONTENT_TYPES])
  contentType!: (typeof KNOWLEDGE_CONTENT_TYPES)[number];

  @ApiProperty({ enum: KNOWLEDGE_DATA_FORMATS })
  @IsIn([...KNOWLEDGE_DATA_FORMATS])
  dataFormat!: (typeof KNOWLEDGE_DATA_FORMATS)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  freeTextContent?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}

export class UpdateKnowledgeDatasetDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ enum: KNOWLEDGE_CONTENT_TYPES })
  @IsOptional()
  @IsIn([...KNOWLEDGE_CONTENT_TYPES])
  contentType?: (typeof KNOWLEDGE_CONTENT_TYPES)[number];

  @ApiPropertyOptional({ enum: KNOWLEDGE_DATA_FORMATS })
  @IsOptional()
  @IsIn([...KNOWLEDGE_DATA_FORMATS])
  dataFormat?: (typeof KNOWLEDGE_DATA_FORMATS)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  freeTextContent?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({ type: [KnowledgeUploadedFileDto] })
  @IsOptional()
  @IsArray()
  files?: KnowledgeUploadedFileDto[];
}

export class KnowledgePreviewHistoryItemDto {
  @ApiProperty({ enum: ['user', 'assistant'] })
  @IsIn(['user', 'assistant'])
  role!: 'user' | 'assistant';

  @ApiProperty()
  @IsString()
  text!: string;
}

export class PreviewKnowledgeDatasetDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ enum: KNOWLEDGE_CONTENT_TYPES })
  @IsOptional()
  @IsIn([...KNOWLEDGE_CONTENT_TYPES])
  contentType?: (typeof KNOWLEDGE_CONTENT_TYPES)[number];

  @ApiPropertyOptional({ enum: KNOWLEDGE_DATA_FORMATS })
  @IsOptional()
  @IsIn([...KNOWLEDGE_DATA_FORMATS])
  dataFormat?: (typeof KNOWLEDGE_DATA_FORMATS)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  freeTextContent?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({ type: [KnowledgeUploadedFileDto] })
  @IsOptional()
  @IsArray()
  files?: KnowledgeUploadedFileDto[];
}

export class PreviewKnowledgeReplyDto {
  @ApiProperty()
  @IsString()
  message!: string;

  @ApiPropertyOptional({ description: 'Dataset being previewed (includes unsaved editor draft)' })
  @IsOptional()
  @IsString()
  datasetId?: string;

  @ApiPropertyOptional({ type: PreviewKnowledgeDatasetDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PreviewKnowledgeDatasetDto)
  dataset?: PreviewKnowledgeDatasetDto;

  @ApiPropertyOptional({ type: [KnowledgePreviewHistoryItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => KnowledgePreviewHistoryItemDto)
  history?: KnowledgePreviewHistoryItemDto[];
}

export class UpsertAiConfigDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  model?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  systemPrompt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;
}
