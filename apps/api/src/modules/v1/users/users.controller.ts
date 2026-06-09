import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { ApiAuth } from '../../../common/decorators/api-auth.decorator';
import { CurrentCompany } from '../../../common/decorators/current-company.decorator';
import { CurrentProfile } from '../../../common/decorators/current-profile.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { PERMISSIONS } from '../../../common/constants/permissions';
import { Profile } from '../../../common/types/profile.types';
import { InviteUserDto, UpdateUserDto, UpdateUserRoleDto } from './dto/user.dto';
import { UsersListQueryDto } from './dto/users-list-query.dto';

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
    @Query() query: UsersListQueryDto,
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

  @Post('invite')
  @Permissions(PERMISSIONS.USERS_WRITE)
  @ApiOperation({ summary: 'Invite a new team member' })
  invite(
    @CurrentProfile() profile: Profile,
    @Body() dto: InviteUserDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.usersService.invite(profile, dto, companyId);
  }

  @Patch(':id')
  @Permissions(PERMISSIONS.USERS_WRITE)
  @ApiOperation({ summary: 'Update team member profile or status' })
  update(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.usersService.update(profile, id, dto, companyId);
  }

  @Delete(':id')
  @Permissions(PERMISSIONS.USERS_WRITE)
  @ApiOperation({ summary: 'Soft-remove team member (deactivate, keep history)' })
  deactivate(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.usersService.deactivate(profile, id, companyId);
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
