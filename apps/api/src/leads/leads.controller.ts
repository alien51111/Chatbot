import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { LeadsService } from './leads.service';
import { CurrentProfile } from '../common/decorators/current-profile.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ROLES } from '../common/constants/roles';
import { Profile } from '../common/types/profile.types';

@Controller('leads')
@Roles(ROLES.ADMIN, ROLES.LOAN_OFFICER)
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Get()
  list(@CurrentProfile() profile: Profile, @Query() query: Record<string, string>) {
    return this.leadsService.listLeads(profile, query);
  }

  @Get(':id/flow-answers')
  getFlowAnswers(@CurrentProfile() profile: Profile, @Param('id') id: string) {
    return this.leadsService.getLeadFlowAnswers(profile, id);
  }

  @Get(':id')
  getOne(@CurrentProfile() profile: Profile, @Param('id') id: string) {
    return this.leadsService.getLead(profile, id);
  }

  @Patch(':id')
  update(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.leadsService.updateLead(profile, id, body);
  }

  @Post('bulk-delete')
  bulkDelete(@CurrentProfile() profile: Profile, @Body() body: { ids?: string[] }) {
    return this.leadsService.deleteLeads(profile, body.ids ?? []);
  }

  @Delete(':id')
  deleteOne(@CurrentProfile() profile: Profile, @Param('id') id: string) {
    return this.leadsService.deleteLead(profile, id);
  }
}
