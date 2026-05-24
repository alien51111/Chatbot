import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { ApiAuth } from '../../../common/decorators/api-auth.decorator';
import { CurrentCompany } from '../../../common/decorators/current-company.decorator';
import { CurrentProfile } from '../../../common/decorators/current-profile.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { PERMISSIONS } from '../../../common/constants/permissions';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';
import { Profile } from '../../../common/types/profile.types';
import { UpdateUserRoleDto } from './dto/user.dto';

@ApiTags('Users')
@ApiAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Permissions(PERMISSIONS.USERS_READ)
  @ApiOperation({ summary: 'List agents and members in the company' })
  list(
    @CurrentProfile() profile: Profile,
    @Query() query: PaginationQueryDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.usersService.list(profile, query, companyId);
  }

  @Get(':id')
  @Permissions(PERMISSIONS.USERS_READ)
  @ApiOperation({ summary: 'Get agent profile and permissions' })
  get(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.usersService.get(profile, id, companyId);
  }

  @Patch(':id/role')
  @Permissions(PERMISSIONS.USERS_WRITE)
  @ApiOperation({ summary: 'Update agent role and permissions' })
  updateRole(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() dto: UpdateUserRoleDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.usersService.updateRole(profile, id, dto, companyId);
  }
}
