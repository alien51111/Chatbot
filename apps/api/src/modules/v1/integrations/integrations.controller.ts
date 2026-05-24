import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { IntegrationsService } from './integrations.service';
import { ApiAuth } from '../../../common/decorators/api-auth.decorator';
import { CurrentCompany } from '../../../common/decorators/current-company.decorator';
import { CurrentProfile } from '../../../common/decorators/current-profile.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { PERMISSIONS } from '../../../common/constants/permissions';
import { Profile } from '../../../common/types/profile.types';
import { SaveIntegrationDto } from './dto/integrations.dto';

@ApiTags('Integrations')
@ApiAuth()
@Controller('integrations')
export class IntegrationsController {
  constructor(private readonly integrationsService: IntegrationsService) {}

  @Get()
  @Permissions(PERMISSIONS.CHANNELS_READ)
  @ApiOperation({ summary: 'List workspace integrations (credentials masked)' })
  list(@CurrentProfile() profile: Profile, @CurrentCompany() companyId?: string) {
    return this.integrationsService.list(profile, companyId);
  }

  @Post(':channel/test')
  @Permissions(PERMISSIONS.CHANNELS_CONNECT)
  @ApiOperation({ summary: 'Test channel connectivity and mark as connected' })
  test(
    @CurrentProfile() profile: Profile,
    @Param('channel') channel: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.integrationsService.test(profile, channel, companyId);
  }

  @Post(':channel')
  @Permissions(PERMISSIONS.CHANNELS_CONNECT)
  @ApiOperation({ summary: 'Save or update channel credentials' })
  save(
    @CurrentProfile() profile: Profile,
    @Param('channel') channel: string,
    @Body() dto: SaveIntegrationDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.integrationsService.save(profile, channel, dto.credentials, companyId);
  }

  @Delete(':channel')
  @Permissions(PERMISSIONS.CHANNELS_CONNECT)
  @ApiOperation({ summary: 'Disconnect a channel (clear credentials)' })
  disconnect(
    @CurrentProfile() profile: Profile,
    @Param('channel') channel: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.integrationsService.disconnect(profile, channel, companyId);
  }
}
