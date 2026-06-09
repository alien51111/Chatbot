import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AutomationService } from './automation.service';
import { ApiAuth } from '../../../common/decorators/api-auth.decorator';
import { CurrentCompany } from '../../../common/decorators/current-company.decorator';
import { CurrentProfile } from '../../../common/decorators/current-profile.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { PERMISSIONS } from '../../../common/constants/permissions';
import { Profile } from '../../../common/types/profile.types';
import {
  CreateAutomationFlowDto,
  SaveFlowDraftDto,
  SimulateFlowDto,
  SubmitQualificationDto,
  UpdateAutomationFlowDto,
} from './dto/automation.dto';

@ApiTags('Automation')
@ApiAuth()
@Controller('automation')
export class AutomationController {
  constructor(private readonly automationService: AutomationService) {}

  @Get('flows')
  @Permissions(PERMISSIONS.AUTOMATION_READ)
  @ApiOperation({ summary: 'List automation workflows' })
  list(@CurrentProfile() profile: Profile, @CurrentCompany() companyId?: string) {
    return this.automationService.list(profile, companyId);
  }

  @Post('flows')
  @Permissions(PERMISSIONS.AUTOMATION_WRITE)
  @ApiOperation({ summary: 'Create an automation workflow' })
  create(
    @CurrentProfile() profile: Profile,
    @Body() dto: CreateAutomationFlowDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.automationService.create(profile, dto, companyId);
  }

  @Get('flows/:id')
  @Permissions(PERMISSIONS.AUTOMATION_READ)
  @ApiOperation({ summary: 'Get automation workflow details' })
  get(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.automationService.get(profile, id, companyId);
  }

  @Patch('flows/:id')
  @Permissions(PERMISSIONS.AUTOMATION_WRITE)
  @ApiOperation({ summary: 'Update automation workflow metadata' })
  update(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() dto: UpdateAutomationFlowDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.automationService.update(profile, id, dto, companyId);
  }

  @Delete('flows/:id')
  @Permissions(PERMISSIONS.AUTOMATION_WRITE)
  @ApiOperation({ summary: 'Delete an automation workflow' })
  remove(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.automationService.remove(profile, id, companyId);
  }

  @Patch('flows/:id/draft')
  @Permissions(PERMISSIONS.AUTOMATION_WRITE)
  @ApiOperation({ summary: 'Save flow builder draft' })
  saveDraft(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() dto: SaveFlowDraftDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.automationService.saveDraft(profile, id, dto, companyId);
  }

  @Post('flows/:id/validate')
  @Permissions(PERMISSIONS.AUTOMATION_READ)
  @ApiOperation({ summary: 'Validate a flow draft without saving' })
  validate(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() dto: SaveFlowDraftDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.automationService.validateDraft(profile, id, dto, companyId);
  }

  @Post('flows/:id/publish')
  @Permissions(PERMISSIONS.AUTOMATION_WRITE)
  @ApiOperation({ summary: 'Publish the current draft as a live flow version' })
  publish(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @CurrentCompany() companyId?: string,
  ) {
    return this.automationService.publish(profile, id, companyId);
  }

  @Post('flows/:id/simulate')
  @Permissions(PERMISSIONS.AUTOMATION_READ)
  @ApiOperation({ summary: 'Simulate one step of a flow (admin test)' })
  simulate(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() dto: SimulateFlowDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.automationService.simulate(profile, id, dto, companyId);
  }

  @Post('flows/:id/trigger')
  @Permissions(PERMISSIONS.AUTOMATION_WRITE)
  @ApiOperation({ summary: 'Manually trigger an automation workflow event' })
  trigger(
    @CurrentProfile() profile: Profile,
    @Param('id') id: string,
    @Body() payload: Record<string, unknown>,
    @CurrentCompany() companyId?: string,
  ) {
    return this.automationService.trigger(profile, id, payload, companyId);
  }

  @Post('qualifications/submit')
  @Permissions(PERMISSIONS.AUTOMATION_WRITE)
  @ApiOperation({ summary: 'Submit qualification results from flow test or manual run' })
  submitQualification(
    @CurrentProfile() profile: Profile,
    @Body() dto: SubmitQualificationDto,
    @CurrentCompany() companyId?: string,
  ) {
    return this.automationService.submitQualification(profile, dto, companyId);
  }
}
