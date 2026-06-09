import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../config/supabase.service';
import { ROLES } from '../common/constants/roles';
import { isMissingRelationError } from '../common/helpers/supabase-errors';
import { Profile } from '../common/types/profile.types';

const QUALIFICATION_STATUSES = new Set(['qualified', 'not_qualified', 'pending']);
const CHANNEL_TYPES = new Set(['whatsapp', 'facebook', 'instagram', 'website', 'app']);

function parsePagination(query: Record<string, string>) {
  const limit = Math.min(Math.max(Number(query.limit ?? 50), 1), 100);
  const offset = Math.max(Number(query.offset ?? 0), 0);
  return { limit, offset };
}

function formatLead(row: Record<string, any>) {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    referenceCode: row.reference_code,
    fullName: row.full_name,
    phone: row.phone,
    email: row.email,
    location: row.location,
    branch: row.branch,
    region: row.region,
    channel: row.channel,
    qualificationStatus: row.qualification_status,
    loanType: row.loan_type,
    loanAmountIqd: row.loan_amount_iqd,
    loanOfferAccepted: row.loan_offer_accepted,
    criteria: row.criteria ?? {},
    qualifiedBy: row.qualified_by,
    qualifiedAt: row.qualified_at,
    metadata: row.metadata ?? {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

@Injectable()
export class LeadsService {
  private readonly logger = new Logger(LeadsService.name);

  constructor(private readonly supabase: SupabaseService) {}

  async listLeads(profile: Profile, query: Record<string, string>) {
    const { limit, offset } = parsePagination(query);

    let dbQuery = this.supabase.client
      .from('leads')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (profile.role === ROLES.LOAN_OFFICER) {
      if (!profile.region) {
        return { leads: [], total: 0, limit, offset };
      }
      dbQuery = dbQuery.eq('region', profile.region);
    } else if (query.region) {
      dbQuery = dbQuery.eq('region', query.region);
    }

    if (query.qualificationStatus) {
      dbQuery = dbQuery.eq('qualification_status', query.qualificationStatus);
    }
    if (query.channel) dbQuery = dbQuery.eq('channel', query.channel);
    if (query.loanOfferAccepted === 'true') {
      dbQuery = dbQuery.eq('loan_offer_accepted', true);
    }
    if (query.search) {
      dbQuery = dbQuery.or(
        `full_name.ilike.%${query.search}%,phone.ilike.%${query.search}%,reference_code.ilike.%${query.search}%`,
      );
    }

    const { data, error, count } = await dbQuery;
    if (error) {
      if (isMissingRelationError(error)) {
        this.logger.warn(
          'leads table is missing — apply apps/api/schema.sql (and schema-flows.sql) in the Supabase SQL editor',
        );
        return { leads: [], total: 0, limit, offset };
      }
      throw error;
    }

    return {
      leads: (data ?? []).map(formatLead),
      total: count ?? 0,
      limit,
      offset,
    };
  }

  async getLeadFlowAnswers(profile: Profile, leadId: string) {
    await this.getLead(profile, leadId);

    const { data, error } = await this.supabase.client
      .from('lead_flow_answers')
      .select('*')
      .eq('lead_id', leadId)
      .order('created_at', { ascending: true });

    if (error) {
      if (isMissingRelationError(error)) {
        return { answers: [] };
      }
      throw error;
    }

    return {
      answers: (data ?? []).map((row) => ({
        id: row.id,
        questionKey: row.question_key,
        questionText: row.question_text,
        answerValue: row.answer_value,
        nodeType: row.node_type,
        createdAt: row.created_at,
      })),
    };
  }

  async getLead(profile: Profile, leadId: string) {
    const { data, error } = await this.supabase.client
      .from('leads')
      .select('*')
      .eq('id', leadId)
      .single();

    if (error || !data) {
      if (isMissingRelationError(error)) {
        throw new NotFoundException('Lead not found');
      }
      throw new NotFoundException('Lead not found');
    }

    if (
      profile.role === ROLES.LOAN_OFFICER &&
      profile.region &&
      data.region !== profile.region
    ) {
      throw new ForbiddenException('Access denied to this lead');
    }

    return { lead: formatLead(data) };
  }

  async updateLead(
    profile: Profile,
    leadId: string,
    body: Record<string, unknown>,
  ) {
    const existing = await this.getLead(profile, leadId);
    const patch: Record<string, unknown> = {};

    if (body.qualificationStatus) {
      if (!QUALIFICATION_STATUSES.has(String(body.qualificationStatus))) {
        throw new ForbiddenException('Invalid qualification status');
      }
      patch.qualification_status = body.qualificationStatus;
      if (['qualified', 'not_qualified'].includes(String(body.qualificationStatus))) {
        patch.qualified_by = profile.id;
        patch.qualified_at = new Date().toISOString();
      }
    }

    const fields = [
      'fullName',
      'phone',
      'email',
      'location',
      'branch',
      'region',
      'loanType',
      'loanAmountIqd',
      'loanOfferAccepted',
      'criteria',
      'metadata',
    ] as const;

    const columnMap: Record<string, string> = {
      fullName: 'full_name',
      loanType: 'loan_type',
      loanAmountIqd: 'loan_amount_iqd',
      loanOfferAccepted: 'loan_offer_accepted',
    };

    for (const field of fields) {
      if (body[field] !== undefined) {
        patch[columnMap[field] ?? field] = body[field];
      }
    }

    if (body.referenceCode !== undefined) {
      const code = String(body.referenceCode).trim();
      if (!code) {
        throw new ForbiddenException('Ticket ID is required');
      }
      patch.reference_code = code;
    }

    if (body.channel !== undefined) {
      const channel = String(body.channel).trim().toLowerCase();
      if (!CHANNEL_TYPES.has(channel)) {
        throw new ForbiddenException('Invalid channel');
      }
      patch.channel = channel;
    }

    if (body.internalNote !== undefined) {
      patch.metadata = {
        ...(existing.lead.metadata ?? {}),
        internalNote: String(body.internalNote),
      };
    }

    const { data, error } = await this.supabase.client
      .from('leads')
      .update(patch)
      .eq('id', leadId)
      .select('*')
      .single();

    if (error || !data) {
      throw error ?? new NotFoundException('Lead not found');
    }

    return { lead: formatLead(data), previous: existing.lead };
  }
}
