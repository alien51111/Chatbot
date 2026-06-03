import { Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { ApiAuth } from '../../../common/decorators/api-auth.decorator';
import { CurrentCompany } from '../../../common/decorators/current-company.decorator';
import { CurrentProfile } from '../../../common/decorators/current-profile.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { PERMISSIONS } from '../../../common/constants/permissions';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';
import { Profile } from '../../../common/types/profile.types';

@ApiTags('Notifications')
@ApiAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @Permissions(PERMISSIONS.NOTIFICATIONS_READ)
  @ApiOperation({ summary: 'List notifications for the current agent' })
  list(
    @CurrentProfile() profile: Profile,
    @Query() query: PaginationQueryDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.notificationsService.list(profile, query, companyId);
  }

  @Patch('read-all')
  @Permissions(PERMISSIONS.NOTIFICATIONS_READ)
  @ApiOperation({ summary: 'Mark all notifications as read' })
  markAllRead(@CurrentProfile() profile: Profile, @CurrentCompany() companyId?: string) {
    return this.notificationsService.markAllRead(profile, companyId);
  }

  @Patch(':id/read')
  @Permissions(PERMISSIONS.NOTIFICATIONS_READ)
  @ApiOperation({ summary: 'Mark a notification as read' })
  markRead(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.notificationsService.markRead(profile, id, companyId);
  }
}
