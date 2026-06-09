import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsObject, IsOptional, IsString, Min } from 'class-validator';
import { SerializedFlowGraph } from '../domain/flow.types';

export class CreateAutomationFlowDto {
  @ApiProperty()
  @IsString()
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateAutomationFlowDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: 'Higher priority wins when multiple flows match' })
  @IsOptional()
  @IsInt()
  @Min(0)
  priority?: number;
}

export class SaveFlowDraftDto {
  @ApiProperty()
  @IsObject()
  graph!: SerializedFlowGraph;
}

export class SimulateFlowDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  text?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  buttonId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  choiceId?: string;

  @ApiPropertyOptional({ description: 'In-memory session state from a prior simulate call' })
  @IsOptional()
  @IsObject()
  sessionState?: Record<string, unknown>;
}

export class SubmitQualificationDto {
  @ApiProperty()
  @IsString()
  flowId!: string;

  @ApiProperty()
  @IsBoolean()
  qualified!: boolean;

  @ApiProperty()
  @IsObject()
  answers!: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  profileFields?: Record<string, { questionText: string; answer: unknown }>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  branchChosen?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  transferredToSupport?: boolean;
}
