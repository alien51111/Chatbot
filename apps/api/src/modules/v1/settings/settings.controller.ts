import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SettingsService } from './settings.service';
import { ApiAuth } from '../../../common/decorators/api-auth.decorator';
import { CurrentCompany } from '../../../common/decorators/current-company.decorator';
import { CurrentProfile } from '../../../common/decorators/current-profile.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { PERMISSIONS } from '../../../common/constants/permissions';
import { Profile } from '../../../common/types/profile.types';
import {
  UpdateAiSettingsDto,
  UpdateGeneralSettingsDto,
  UpdateNotificationPreferencesDto,
} from './dto/settings.dto';

@ApiTags('Settings')
@ApiAuth()
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get('general')
  @Permissions(PERMISSIONS.COMPANIES_READ)
  @ApiOperation({ summary: 'Get general company settings' })
  getGeneral(@CurrentProfile() profile: Profile, @CurrentCompany() companyId?: string) {
    return this.settingsService.getGeneral(profile, companyId);
  }

  @Patch('general')
  @Permissions(PERMISSIONS.COMPANIES_WRITE)
  @ApiOperation({ summary: 'Update general company settings' })
  updateGeneral(
    @CurrentProfile() profile: Profile,
    @Body() dto: UpdateGeneralSettingsDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.settingsService.updateGeneral(profile, dto, companyId);
  }

  @Get('notifications')
  @Permissions(PERMISSIONS.NOTIFICATIONS_READ)
  @ApiOperation({ summary: 'Get email notification preferences' })
  getNotifications(
    @CurrentProfile() profile: Profile,
    @CurrentCompany() companyId?: string,
  ) {
    return this.settingsService.getNotifications(profile, companyId);
  }

  @Patch('notifications')
  @Permissions(PERMISSIONS.NOTIFICATIONS_READ)
  @ApiOperation({ summary: 'Update email notification preferences' })
  updateNotifications(
    @CurrentProfile() profile: Profile,
    @Body() dto: UpdateNotificationPreferencesDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.settingsService.updateNotifications(profile, dto, companyId);
  }

  @Get('ai')
  @Permissions(PERMISSIONS.AI_READ)
  @ApiOperation({ summary: 'Get AI configuration for the workspace' })
  getAi(@CurrentProfile() profile: Profile, @CurrentCompany() companyId?: string) {
    return this.settingsService.getAi(profile, companyId);
  }

  @Patch('ai')
  @Permissions(PERMISSIONS.AI_WRITE)
  @ApiOperation({ summary: 'Update AI configuration for the workspace' })
  updateAi(
    @CurrentProfile() profile: Profile,
    @Body() dto: UpdateAiSettingsDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.settingsService.updateAi(profile, dto, companyId);
  }
}
