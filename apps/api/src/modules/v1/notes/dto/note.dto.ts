import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateNoteDto {
  @ApiProperty()
  @IsString()
  body!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  conversationId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  visibility?: string;
}
