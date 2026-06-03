import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ContactsService } from './contacts.service';
import { ApiAuth } from '../../../common/decorators/api-auth.decorator';
import { CurrentCompany } from '../../../common/decorators/current-company.decorator';
import { CurrentProfile } from '../../../common/decorators/current-profile.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { PERMISSIONS } from '../../../common/constants/permissions';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';
import { Profile } from '../../../common/types/profile.types';
import { CreateContactDto, UpdateContactDto } from './dto/contact.dto';

@ApiTags('Contacts')
@ApiAuth()
@Controller('contacts')
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  @Get()
  @Permissions(PERMISSIONS.CONTACTS_READ)
  @ApiOperation({ summary: 'List contacts for the company' })
  list(
    @CurrentProfile() profile: Profile,
    @Query() query: PaginationQueryDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.contactsService.list(profile, query, companyId);
  }

  @Post()
  @Permissions(PERMISSIONS.CONTACTS_WRITE)
  @ApiOperation({ summary: 'Create a contact' })
  create(
    @CurrentProfile() profile: Profile,
    @Body() dto: CreateContactDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.contactsService.create(profile, dto, companyId);
  }

  @Get(':id')
  @Permissions(PERMISSIONS.CONTACTS_READ)
  @ApiOperation({ summary: 'Get contact details' })
  get(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.contactsService.get(profile, id, companyId);
  }

  @Patch(':id')
  @Permissions(PERMISSIONS.CONTACTS_WRITE)
  @ApiOperation({ summary: 'Update a contact' })
  update(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() dto: UpdateContactDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.contactsService.update(profile, id, dto, companyId);
  }
}
