import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ChannelsService } from './channels.service';
import { ApiAuth } from '../../../common/decorators/api-auth.decorator';
import { CurrentCompany } from '../../../common/decorators/current-company.decorator';
import { CurrentProfile } from '../../../common/decorators/current-profile.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { PERMISSIONS } from '../../../common/constants/permissions';
import { Profile } from '../../../common/types/profile.types';
import { ConnectChannelDto, UpdateChannelDto } from './dto/channel.dto';

@ApiTags('Channels')
@ApiAuth()
@Controller('channels')
export class ChannelsController {
  constructor(private readonly channelsService: ChannelsService) {}

  @Get()
  @Permissions(PERMISSIONS.CHANNELS_READ)
  @ApiOperation({ summary: 'List channel integrations for the company' })
  list(@CurrentProfile() profile: Profile, @CurrentCompany() companyId?: string) {
    return this.channelsService.list(profile, companyId);
  }

  @Post('connect')
  @Permissions(PERMISSIONS.CHANNELS_CONNECT)
  @ApiOperation({ summary: 'Connect a WhatsApp, Messenger, or Instagram channel' })
  connect(
    @CurrentProfile() profile: Profile,
    @Body() dto: ConnectChannelDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.channelsService.connect(profile, dto, companyId);
  }

  @Get(':id')
  @Permissions(PERMISSIONS.CHANNELS_READ)
  @ApiOperation({ summary: 'Get channel connection details' })
  get(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.channelsService.get(profile, id, companyId);
  }

  @Patch(':id')
  @Permissions(PERMISSIONS.CHANNELS_WRITE)
  @ApiOperation({ summary: 'Update channel settings' })
  update(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() dto: UpdateChannelDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.channelsService.update(profile, id, dto, companyId);
  }

  @Post(':id/disconnect')
  @Permissions(PERMISSIONS.CHANNELS_CONNECT)
  @ApiOperation({ summary: 'Disconnect a channel integration' })
  disconnect(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.channelsService.disconnect(profile, id, companyId);
  }

  @Post(':id/reconnect')
  @Permissions(PERMISSIONS.CHANNELS_CONNECT)
  @ApiOperation({ summary: 'Reconnect a channel integration' })
  reconnect(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.channelsService.reconnect(profile, id, companyId);
  }

  @Post(':id/sync')
  @Permissions(PERMISSIONS.CHANNELS_CONNECT)
  @ApiOperation({ summary: 'Trigger channel data sync' })
  sync(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.channelsService.sync(profile, id, companyId);
  }

  @Get(':id/status')
  @Permissions(PERMISSIONS.CHANNELS_READ)
  @ApiOperation({ summary: 'Get channel connection status' })
  status(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.channelsService.status(profile, id, companyId);
  }
}
