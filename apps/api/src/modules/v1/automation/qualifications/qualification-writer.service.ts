import { Injectable } from '@nestjs/common';
import { NOTIFICATION_TYPES } from '../../../../common/constants/notification-types';
import { SupabaseService } from '../../../../config/supabase.service';
import { NotificationsService } from '../../notifications/notifications.service';
import {
  deriveProfileFields,
  questionFreeTextAnswerKey,
  questionMcAnswerKey,
  questionYesNoAnswerKey,
} from '../domain/answer-keys';
import {
  ExecutionGraph,
  QualificationSubmitPayload,
} from '../domain/flow.types';

function referenceCode(): string {
  return `VIT-${Date.now().toString(36).toUpperCase()}`;
}

function mapChannel(channel: string): string {
  return channel.toLowerCase();
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function asUuid(value: string | null | undefined): string | null {
  if (!value || !UUID_RE.test(value)) return null;
  return value;
}

function extractName(
  profileFields: QualificationSubmitPayload['profileFields'],
  fallback?: string | null,
): string {
  for (const [key, field] of Object.entries(profileFields)) {
    if (/name|full_name|fullname/i.test(key)) {
      return String(field.answer ?? '').trim() || fallback || 'Unknown';
    }
  }
  return fallback?.trim() || 'Unknown';
}

function extractPhone(
  profileFields: QualificationSubmitPayload['profileFields'],
  fallback?: string | null,
): string | null {
  for (const [key, field] of Object.entries(profileFields)) {
    if (/phone|mobile|whatsapp/i.test(key)) {
      const val = String(field.answer ?? '').trim();
      if (val) return val;
    }
  }
  return fallback ?? null;
}

@Injectable()
export class QualificationWriterService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly notifications: NotificationsService,
  ) {}

  private get db() {
    return this.supabase.client;
  }

  async submit(payload: QualificationSubmitPayload, uiNodes: ExecutionGraph['nodes']) {
    const profileFields = payload.profileFields;
    const fullName = extractName(profileFields, payload.fullName);
    const phone = extractPhone(profileFields, payload.phone);

    const qualificationStatus = payload.qualified ? 'qualified' : 'not_qualified';
    const conversationId = asUuid(payload.conversationId);
    const flowSessionId = asUuid(payload.flowSessionId);

    const existingQuery = conversationId
      ? await this.db.from('leads').select('id').eq('conversation_id', conversationId).maybeSingle()
      : { data: null };

    const leadPatch = {
      company_id: payload.companyId,
      conversation_id: conversationId,
      full_name: fullName,
      phone,
      channel: mapChannel(payload.channel),
      qualification_status: qualificationStatus,
      branch: payload.branchChosen,
      criteria: {
        ...(payload.criteria ?? {}),
        flowId: payload.flowId,
        flowSessionId: payload.flowSessionId,
        transferredToSupport: payload.transferredToSupport ?? false,
        simulation: payload.simulation ?? false,
      },
      flow_id: asUuid(payload.flowId) ?? payload.flowId,
      flow_session_id: flowSessionId,
      metadata: {
        profileFields,
        endMessage: payload.endMessage,
        simulation: payload.simulation ?? false,
      },
      qualified_at: new Date().toISOString(),
    };

    let leadId: string;
    const existing = existingQuery.data;

    if (existing?.id) {
      const { data, error } = await this.db
        .from('leads')
        .update(leadPatch)
        .eq('id', existing.id)
        .select('id, region')
        .single();
      if (error || !data) throw error ?? new Error('Failed to update lead');
      leadId = String(data.id);

      if (conversationId) {
        await this.notifications.notifyLoanOfficersForLead(payload.companyId, {
          type:
            qualificationStatus === 'qualified'
              ? NOTIFICATION_TYPES.LEAD_QUALIFIED
              : NOTIFICATION_TYPES.LEAD_NOT_QUALIFIED,
          fullName,
          leadId,
          conversationId,
          channel: mapChannel(payload.channel),
          region: (data.region as string | null) ?? null,
          qualificationStatus,
        });
      }
    } else {
      const { data, error } = await this.db
        .from('leads')
        .insert({
          ...leadPatch,
          reference_code: referenceCode(),
        })
        .select('id, region')
        .single();
      if (error || !data) throw error ?? new Error('Failed to create lead');
      leadId = String(data.id);

      if (conversationId) {
        await this.notifications.notifyLoanOfficersForLead(payload.companyId, {
          type: NOTIFICATION_TYPES.LEAD_NEW,
          fullName,
          leadId,
          conversationId,
          channel: mapChannel(payload.channel),
          region: (data.region as string | null) ?? null,
          qualificationStatus,
        });
      }
    }

    return { leadId, qualificationStatus };
  }

  async submitManual(params: {
    companyId: string;
    conversationId?: string | null;
    flowId: string;
    flowSessionId?: string | null;
    flowVersionId?: string | null;
    channel: string;
    qualified: boolean;
    answers: Record<string, unknown>;
    graph: ExecutionGraph;
    profileFields?: QualificationSubmitPayload['profileFields'];
    branchChosen?: string | null;
    transferredToSupport?: boolean;
    simulation?: boolean;
  }) {
    const uiNodes = Object.values(params.graph.nodes).map((n) => ({
      type: n.type,
      data: n.data,
    }));

    const profileFields =
      params.profileFields ?? deriveProfileFields(uiNodes, params.answers);

    const result = await this.submit(
      {
        companyId: params.companyId,
        conversationId: params.conversationId ?? null,
        flowId: params.flowId,
        flowSessionId: params.flowSessionId ?? null,
        flowVersionId: params.flowVersionId ?? null,
        channel: params.channel,
        qualified: params.qualified,
        profileFields,
        branchChosen: params.branchChosen,
        transferredToSupport: params.transferredToSupport,
        simulation: params.simulation,
      },
      params.graph.nodes,
    );

    await this.persistAnswers({
      leadId: result.leadId,
      companyId: params.companyId,
      flowId: params.flowId,
      flowVersionId: params.flowVersionId ?? null,
      nodes: uiNodes,
      answers: params.answers,
    });

    return result;
  }

  async submitFromGraph(params: {
    companyId: string;
    conversationId: string;
    flowId: string;
    flowSessionId: string;
    flowVersionId: string;
    channel: string;
    qualified: boolean;
    answers: Record<string, unknown>;
    graph: ExecutionGraph;
    branchChosen?: string | null;
    transferredToSupport?: boolean;
    endMessage?: string | null;
    fullName?: string | null;
    phone?: string | null;
  }) {
    const uiNodes = Object.values(params.graph.nodes).map((n) => ({
      type: n.type,
      data: n.data,
    }));

    const profileFields = deriveProfileFields(uiNodes, params.answers);

    const result = await this.submit(
      {
        companyId: params.companyId,
        conversationId: params.conversationId,
        flowId: params.flowId,
        flowSessionId: params.flowSessionId,
        flowVersionId: params.flowVersionId,
        channel: params.channel,
        qualified: params.qualified,
        fullName: params.fullName,
        phone: params.phone,
        profileFields,
        branchChosen: params.branchChosen,
        transferredToSupport: params.transferredToSupport,
        endMessage: params.endMessage,
      },
      params.graph.nodes,
    );

    await this.persistAnswers({
      leadId: result.leadId,
      companyId: params.companyId,
      flowId: params.flowId,
      flowVersionId: params.flowVersionId,
      nodes: Object.values(params.graph.nodes).map((n) => ({
        type: n.type,
        data: n.data,
      })),
      answers: params.answers,
    });

    return result;
  }

  private async persistAnswers(params: {
    leadId: string;
    companyId: string;
    flowId: string;
    flowVersionId: string | null;
    nodes: { type: string; data: Record<string, unknown> }[];
    answers: Record<string, unknown>;
  }) {
    const flowVersionId = asUuid(params.flowVersionId);
    if (!flowVersionId) return;

    const flowId = asUuid(params.flowId);
    if (!flowId) return;

    const rows: Record<string, unknown>[] = [];

    for (const node of params.nodes) {
      if (!node.data.saveToProfile) continue;

      let key = '';
      if (node.type === 'questionYesNo') key = questionYesNoAnswerKey(node.data);
      else if (node.type === 'questionFreeText') key = questionFreeTextAnswerKey(node.data);
      else if (node.type === 'questionMultipleChoice') key = questionMcAnswerKey(node.data);
      else continue;

      const answer = params.answers[key];
      if (answer === undefined) continue;

      rows.push({
        lead_id: params.leadId,
        company_id: params.companyId,
        flow_id: flowId,
        flow_version_id: flowVersionId,
        question_key: key,
        question_text: String(node.data.questionText ?? ''),
        answer_value: answer,
        node_type: node.type,
        save_to_profile: true,
      });
    }

    if (rows.length === 0) return;

    const { error } = await this.db.from('lead_flow_answers').upsert(rows, {
      onConflict: 'lead_id,question_key',
    });
    if (error) throw error;
  }
}
