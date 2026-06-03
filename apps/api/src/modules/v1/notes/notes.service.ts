import { Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../../../config/supabase.service';
import { TenantAwareService } from '../../../common/services/tenant-aware.service';
import { TenantScopeService } from '../../../common/services/tenant-scope.service';
import { Profile } from '../../../common/types/profile.types';
import { CreateNoteDto } from './dto/note.dto';

function formatNote(row: Record<string, unknown>) {
  return {
    id: row.id,
    companyId: row.company_id,
    conversationId: row.conversation_id,
    authorId: row.author_id,
    body: row.body,
    visibility: row.visibility ?? 'internal',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

@Injectable()
export class NotesService extends TenantAwareService {
  constructor(supabase: SupabaseService, tenantScope: TenantScopeService) {
    super(supabase, tenantScope);
  }

  async listForConversation(
    profile: Profile,
    conversationId: string,
    companyId?: string,
  ) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('internal_notes')
      .select('*')
      .eq('company_id', scopedCompanyId)
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return { notes: (data ?? []).map(formatNote) };
  }

  async create(profile: Profile, dto: CreateNoteDto, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('internal_notes')
      .insert({
        company_id: scopedCompanyId,
        conversation_id: dto.conversationId,
        author_id: profile.id,
        body: dto.body,
        visibility: dto.visibility ?? 'internal',
      })
      .select('*')
      .single();

    if (error || !data) throw error ?? new Error('Failed to create note');
    return { note: formatNote(data) };
  }

  async get(profile: Profile, id: string, companyId?: string) {
    const { companyId: scopedCompanyId } = await this.tenant(profile, companyId);

    const { data, error } = await this.db
      .from('internal_notes')
      .select('*')
      .eq('id', id)
      .eq('company_id', scopedCompanyId)
      .single();

    if (error || !data) throw new NotFoundException('Note not found');
    return { note: formatNote(data) };
  }
}
