import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UploadsService } from './uploads.service';
import { ApiAuth } from '../../../common/decorators/api-auth.decorator';
import { CurrentCompany } from '../../../common/decorators/current-company.decorator';
import { CurrentProfile } from '../../../common/decorators/current-profile.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { PERMISSIONS } from '../../../common/constants/permissions';
import { Profile } from '../../../common/types/profile.types';
import { CompleteUploadDto, CreateUploadDto } from './dto/upload.dto';

@ApiTags('Uploads')
@ApiAuth()
@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post()
  @Permissions(PERMISSIONS.UPLOADS_WRITE)
  @ApiOperation({
    summary: 'Create a media upload session (images, documents, voice notes, videos)',
  })
  create(
    @CurrentProfile() profile: Profile,
    @Body() dto: CreateUploadDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.uploadsService.create(profile, dto, companyId);
  }

  @Post(':id/complete')
  @Permissions(PERMISSIONS.UPLOADS_WRITE)
  @ApiOperation({ summary: 'Mark an upload as complete after file transfer' })
  complete(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() dto: CompleteUploadDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.uploadsService.complete(profile, id, dto, companyId);
  }

  @Get(':id')
  @Permissions(PERMISSIONS.UPLOADS_WRITE)
  @ApiOperation({ summary: 'Get upload metadata' })
  get(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.uploadsService.get(profile, id, companyId);
  }
}
