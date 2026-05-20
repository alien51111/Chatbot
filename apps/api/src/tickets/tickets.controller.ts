import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { TicketsService } from './tickets.service';
import { CurrentProfile } from '../common/decorators/current-profile.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ROLES } from '../common/constants/roles';
import { Profile } from '../common/types/profile.types';

@Controller('tickets')
@Roles(ROLES.ADMIN, ROLES.SUPPORT, ROLES.SUPERVISOR)
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @Get()
  list(@CurrentProfile() profile: Profile, @Query() query: Record<string, string>) {
    return this.ticketsService.listTickets(profile, query);
  }

  @Get(':id')
  getOne(@CurrentProfile() profile: Profile, @Param('id') id: string) {
    return this.ticketsService.getTicket(profile, id);
  }

  @Post()
  create(@CurrentProfile() profile: Profile, @Body() body: Record<string, unknown>) {
    return this.ticketsService.createTicket(profile, body as any);
  }

  @Patch(':id')
  update(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.ticketsService.updateTicket(profile, id, body);
  }
}
