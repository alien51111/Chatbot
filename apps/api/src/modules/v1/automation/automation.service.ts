import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../../../config/supabase.service';
import { REALTIME_EVENTS } from '../../../common/constants/platform';
import { isMissingRelationError } from '../../../common/helpers/supabase-errors';
import { TenantAwareService } from '../../../common/services/tenant-aware.service';
import { TenantScopeService } from '../../../common/services/tenant-scope.service';
import { Profile } from '../../../common/types/profile.types';
import { SocketEventsService } from '../../../socket/socket-events.service';
import { FlowGraphBuilder } from './builder/flow-graph.builder';
import { FlowValidatorService } from './validation/flow-validator.service';
import { FlowEngineService } from './engine/flow-engine.service';
import { QualificationWriterService } from './qualifications/qualification-writer.service';
import {
  CreateAutomationFlowDto,
  SaveFlowDraftDto,
  SimulateFlowDto,
  SubmitQualificationDto,
  UpdateAutomationFlowDto,
} from './dto/automation.dto';
import {
  FlowSessionRecord,
  SerializedFlowGraph,
} from './domain/flow.types';

function formatFlow(row: Record<string, unknown>) {
  const draftGraph = (row.draft_graph as SerializedFlowGraph | null) ?? null;
  const platformGreeting =
    (row.platform_greeting as { enabled: boolean; text: string } | null) ??
    draftGraph?.greeting ??
    { enabled: false, text: '' };

  return {
    id: String(row.id),
    companyId: String(row.company_id),
    name: row.name,
    description: row.description ?? '',
    status: row.status ?? 'draft',
    trigger: row.trigger,
    isActive: row.is_active,
    priority: Number(row.priority ?? 0),
    draftGraph,
    platformGreeting,
    publishedVersionId: row.published_version_id ? String(row.published_version_id) : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

@Injectable()
export class AutomationService extends TenantAwareService {
  private readonly logger = new Logger(AutomationService.name);

  constructor(
    supabase: SupabaseService,
    tenantScope: TenantScopeService,
    private readonly socketEvents: SocketEventsService,
    private readonly graphBuilder: FlowGraphBuilder,
    private readonly validator: FlowValidatorService,
    private readonly engine: FlowEngineService,
    private readonly qualifications: QualificationWriterService,
  ) {
    super(supabase, tenantScope);
  }

  async list(profile: Profile, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('automation_flows')
      .select('*')
      .eq('company_id', scopedCompanyId)
      .order('created_at', { ascending: false });

    if (error) {
      if (isMissingRelationError(error)) {
        this.logger.warn(
          'automation_flows table is missing — apply apps/api/schema-multitenant.sql and schema-flows.sql',
        );
        return { flows: [] };
      }
      throw error;
    }
    return { flows: (data ?? []).map(formatFlow) };
  }

  async create(profile: Profile, dto: CreateAutomationFlowDto, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('automation_flows')
      .insert({
        company_id: scopedCompanyId,
        name: dto.name,
        description: dto.description ?? '',
        trigger: 'message_received',
        draft_graph: {},
        status: 'draft',
        is_active: false,
        priority: 0,
      })
      .select('*')
      .single();

    if (error || !data) throw error ?? new Error('Failed to create flow');
    return { flow: formatFlow(data) };
  }

  async get(profile: Profile, id: string, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('automation_flows')
      .select('*')
      .eq('id', id)
      .eq('company_id', scopedCompanyId)
      .single();

    if (error || !data) throw new NotFoundException('Automation flow not found');
    return { flow: formatFlow(data) };
  }

  async update(
    profile: Profile,
    id: string,
    dto: UpdateAutomationFlowDto,
    companyId?: string,
  ) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const patch: Record<string, unknown> = {};
    if (dto.name !== undefined) patch.name = dto.name;
    if (dto.description !== undefined) patch.description = dto.description;
    if (dto.isActive !== undefined) {
      patch.is_active = dto.isActive;

      const { data: current } = await this.db
        .from('automation_flows')
        .select('draft_graph')
        .eq('id', id)
        .eq('company_id', scopedCompanyId)
        .maybeSingle();

      const draft = current?.draft_graph;
      if (draft && typeof draft === 'object' && !Array.isArray(draft)) {
        patch.draft_graph = { ...(draft as Record<string, unknown>), isActive: dto.isActive };
      }
    }
    if (dto.priority !== undefined) patch.priority = dto.priority;

    const { data, error } = await this.db
      .from('automation_flows')
      .update(patch)
      .eq('id', id)
      .eq('company_id', scopedCompanyId)
      .select('*')
      .single();

    if (error || !data) throw new NotFoundException('Automation flow not found');
    return { flow: formatFlow(data) };
  }

  async remove(profile: Profile, id: string, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('automation_flows')
      .delete()
      .eq('id', id)
      .eq('company_id', scopedCompanyId)
      .select('id')
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundException('Automation flow not found');

    this.socketEvents.emitToCompany(scopedCompanyId, REALTIME_EVENTS.AUTOMATION_TRIGGERED, {
      flowId: id,
      action: 'deleted',
    });

    return { deleted: true, flowId: id };
  }

  async saveDraft(
    profile: Profile,
    id: string,
    dto: SaveFlowDraftDto,
    companyId?: string,
  ) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const graph = { ...dto.graph, flowId: id };
    const report = this.validator.validate(graph);

    const { data, error } = await this.db
      .from('automation_flows')
      .update({
        name: graph.flowName || undefined,
        is_active: graph.isActive,
        draft_graph: graph,
        platform_greeting: graph.greeting,
        status: report.valid ? 'draft' : 'draft_invalid',
      })
      .eq('id', id)
      .eq('company_id', scopedCompanyId)
      .select('*')
      .single();

    if (error || !data) throw new NotFoundException('Automation flow not found');
    return { flow: formatFlow(data), validation: report };
  }

  async validateDraft(
    profile: Profile,
    id: string,
    dto: SaveFlowDraftDto,
    companyId?: string,
  ) {
    await this.get(profile, id, companyId);
    const report = this.validator.validate({ ...dto.graph, flowId: id });
    return { validation: report };
  }

  async publish(profile: Profile, id: string, companyId?: string) {
    const { flow } = await this.get(profile, id, companyId);
    const graph = flow.draftGraph;

    if (!graph?.nodes?.length) {
      throw new BadRequestException('Save a valid flow draft before publishing');
    }

    const report = this.validator.validate(graph);
    if (!report.valid) {
      throw new BadRequestException({
        message: 'Flow validation failed',
        validation: report,
      });
    }

    const executionGraph = this.graphBuilder.build(graph);

    const { data: latest } = await this.db
      .from('automation_flow_versions')
      .select('version_number')
      .eq('flow_id', id)
      .order('version_number', { ascending: false })
      .limit(1)
      .maybeSingle();

    const versionNumber = (latest?.version_number ?? 0) + 1;

    const { data: version, error: versionError } = await this.db
      .from('automation_flow_versions')
      .insert({
        flow_id: id,
        company_id: flow.companyId,
        version_number: versionNumber,
        ui_graph: graph,
        execution_graph: graph,
        validation_report: report,
        published_by: profile.id,
      })
      .select('*')
      .single();

    if (versionError || !version) throw versionError ?? new Error('Publish failed');

    const { data, error } = await this.db
      .from('automation_flows')
      .update({
        status: 'published',
        published_version_id: version.id,
        is_active: graph.isActive,
        platform_greeting: graph.greeting,
      })
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) throw error ?? new Error('Failed to update flow after publish');

    this.socketEvents.emitToCompany(flow.companyId, REALTIME_EVENTS.AUTOMATION_TRIGGERED, {
      flowId: id,
      action: 'published',
      versionNumber,
    });

    return {
      flow: formatFlow(data),
      version: {
        id: version.id,
        versionNumber,
        publishedAt: version.published_at,
      },
      validation: report,
    };
  }

  async simulate(
    profile: Profile,
    id: string,
    dto: SimulateFlowDto,
    companyId?: string,
  ) {
    const { flow } = await this.get(profile, id, companyId);
    const graphPayload = flow.draftGraph;

    if (!graphPayload?.nodes?.length) {
      throw new BadRequestException('No draft graph to simulate');
    }

    const graph = this.graphBuilder.build(graphPayload);
    const prior = dto.sessionState as Partial<FlowSessionRecord> | undefined;

    const session: FlowSessionRecord = {
      id: prior?.id ?? 'simulate',
      company_id: flow.companyId,
      conversation_id: prior?.conversation_id ?? 'simulate',
      flow_id: id,
      flow_version_id: prior?.flow_version_id ?? 'simulate',
      channel: prior?.channel ?? 'whatsapp',
      current_node_id: prior?.current_node_id ?? graph.triggerNodeId,
      variables: prior?.variables ?? {},
      answers: prior?.answers ?? {},
      awaiting_input: Boolean(prior?.awaiting_input),
      status: prior?.status ?? 'active',
      visit_counts: prior?.visit_counts ?? {},
      version: prior?.version ?? 0,
    };

    const result = this.engine.simulateStep({
      graph,
      session,
      input: dto.text || dto.buttonId || dto.choiceId
        ? { text: dto.text, buttonId: dto.buttonId, choiceId: dto.choiceId }
        : undefined,
    });

    return {
      messages: result.messages,
      sessionState: session,
      completed: result.completed,
    };
  }

  async submitQualification(
    profile: Profile,
    dto: SubmitQualificationDto,
    companyId?: string,
  ) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);
    const { flow } = await this.get(profile, dto.flowId, companyId);

    if (!flow.draftGraph?.nodes?.length) {
      throw new BadRequestException('Flow draft is required for qualification mapping');
    }

    const graph = this.graphBuilder.build(flow.draftGraph);

    const result = await this.qualifications.submitManual({
      companyId: scopedCompanyId,
      conversationId: null,
      flowId: dto.flowId,
      flowSessionId: null,
      flowVersionId: flow.publishedVersionId,
      channel: 'whatsapp',
      qualified: dto.qualified,
      answers: dto.answers,
      graph,
      profileFields: dto.profileFields,
      branchChosen: dto.branchChosen ?? null,
      transferredToSupport: dto.transferredToSupport,
      simulation: true,
    });

    return { leadId: result.leadId, qualificationStatus: result.qualificationStatus };
  }

  async trigger(profile: Profile, id: string, payload: Record<string, unknown>, companyId?: string) {
    const { flow } = await this.get(profile, id, companyId);
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    this.socketEvents.emitToCompany(scopedCompanyId, REALTIME_EVENTS.AUTOMATION_TRIGGERED, {
      flowId: flow.id,
      payload,
      triggeredBy: profile.id,
    });

    return { accepted: true, flowId: flow.id };
  }
}
