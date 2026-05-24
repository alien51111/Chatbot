import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsIn, IsOptional, IsString } from 'class-validator';
import { ROLES } from '../../../../common/constants/roles';

export class UpdateUserRoleDto {
  @ApiProperty({ enum: Object.values(ROLES) })
  @IsIn(Object.values(ROLES))
  role!: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  permissions?: string[];
}
