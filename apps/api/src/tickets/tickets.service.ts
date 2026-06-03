import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../config/supabase.service';
import { ROLES, isSupportAgentRole } from '../common/constants/roles';
import { Profile } from '../common/types/profile.types';
import { SocketEventsService } from '../socket/socket-events.service';

const TICKET_STATUSES = new Set(['open', 'in_progress', 'resolved', 'closed']);
const TICKET_PRIORITIES = new Set(['low', 'normal', 'high', 'urgent']);
const ISSUE_TYPES = new Set(['complaint', 'general', 'loan', 'other']);

function parsePagination(query: Record<string, string>) {
  const limit = Math.min(Math.max(Number(query.limit ?? 50), 1), 100);
  const offset = Math.max(Number(query.offset ?? 0), 0);
  return { limit, offset };
}

function generateTicketNumber() {
  const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `TKT-${Date.now().toString(36).toUpperCase()}-${suffix}`;
}

function formatTicket(row: Record<string, any>) {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    ticketNumber: row.ticket_number,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    issueType: row.issue_type,
    createdBy: row.created_by,
    assignedTo: row.assigned_to,
    resolvedAt: row.resolved_at,
    metadata: row.metadata ?? {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

@Injectable()
export class TicketsService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly socketEvents: SocketEventsService,
  ) {}

  async listTickets(profile: Profile, query: Record<string, string>) {
    const { limit, offset } = parsePagination(query);

    let dbQuery = this.supabase.client
      .from('tickets')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (isSupportAgentRole(profile.role)) {
      dbQuery = dbQuery.or(`assigned_to.eq.${profile.id},created_by.eq.${profile.id}`);
    }

    if (query.status) dbQuery = dbQuery.eq('status', query.status);
    if (query.priority) dbQuery = dbQuery.eq('priority', query.priority);
    if (query.conversationId) {
      dbQuery = dbQuery.eq('conversation_id', query.conversationId);
    }

    const { data, error, count } = await dbQuery;
    if (error) throw error;

    return {
      tickets: (data ?? []).map(formatTicket),
      total: count ?? 0,
      limit,
      offset,
    };
  }

  async getTicket(profile: Profile, ticketId: string) {
    const { data, error } = await this.supabase.client
      .from('tickets')
      .select('*')
      .eq('id', ticketId)
      .single();

    if (error || !data) {
      throw new NotFoundException('Ticket not found');
    }

    if (
      isSupportAgentRole(profile.role) &&
      data.assigned_to !== profile.id &&
      data.created_by !== profile.id
    ) {
      throw new ForbiddenException('Access denied to this ticket');
    }

    return { ticket: formatTicket(data) };
  }

  async createTicket(
    profile: Profile,
    body: {
      conversationId: string;
      title: string;
      description?: string;
      priority?: string;
      issueType?: string;
      assignedTo?: string;
      metadata?: Record<string, unknown>;
    },
  ) {
    if (!body.conversationId || !body.title?.trim()) {
      throw new ForbiddenException('conversationId and title are required');
    }

    if (body.priority && !TICKET_PRIORITIES.has(body.priority)) {
      throw new ForbiddenException('Invalid priority');
    }
    if (body.issueType && !ISSUE_TYPES.has(body.issueType)) {
      throw new ForbiddenException('Invalid issue type');
    }

    const { data, error } = await this.supabase.client
      .from('tickets')
      .insert({
        conversation_id: body.conversationId,
        ticket_number: generateTicketNumber(),
        title: body.title.trim(),
        description: body.description ?? null,
        priority: body.priority ?? 'normal',
        issue_type: body.issueType ?? null,
        created_by: profile.id,
        assigned_to: body.assignedTo ?? null,
        metadata: body.metadata ?? {},
      })
      .select('*')
      .single();

    if (error || !data) throw error;

    const ticket = formatTicket(data);
    this.socketEvents.emitToConversation(body.conversationId, 'ticket:created', ticket);
    if (body.assignedTo) {
      this.socketEvents.emitToAgent(body.assignedTo, 'ticket:created', ticket);
    }

    return { ticket };
  }

  async updateTicket(
    profile: Profile,
    ticketId: string,
    body: Record<string, unknown>,
  ) {
    await this.getTicket(profile, ticketId);

    const patch: Record<string, unknown> = {};
    if (body.status) {
      if (!TICKET_STATUSES.has(String(body.status))) {
        throw new ForbiddenException('Invalid status');
      }
      patch.status = body.status;
      if (body.status === 'resolved' || body.status === 'closed') {
        patch.resolved_at = new Date().toISOString();
      }
    }
    if (body.priority) patch.priority = body.priority;
    if (body.issueType) patch.issue_type = body.issueType;
    if (body.assignedTo !== undefined) patch.assigned_to = body.assignedTo;
    if (body.description !== undefined) patch.description = body.description;
    if (body.metadata) patch.metadata = body.metadata;

    const { data, error } = await this.supabase.client
      .from('tickets')
      .update(patch)
      .eq('id', ticketId)
      .select('*')
      .single();

    if (error || !data) throw error ?? new NotFoundException('Ticket not found');

    return { ticket: formatTicket(data) };
  }
}
