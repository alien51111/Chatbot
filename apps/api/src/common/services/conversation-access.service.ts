import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../../config/supabase.service';
import { ROLES, isSupportAgentRole } from '../constants/roles';
import { Profile } from '../types/profile.types';

@Injectable()
export class ConversationAccessService {
  constructor(private readonly supabase: SupabaseService) {}

  async canAccessConversation(
    profile: Profile,
    conversationId: string,
  ): Promise<boolean> {
    if (profile.role === ROLES.ADMIN) {
      return true;
    }

    const { data: conversation } = await this.supabase.client
      .from('conversations')
      .select('id, assigned_agent_id, region')
      .eq('id', conversationId)
      .single();

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    if (isSupportAgentRole(profile.role)) {
      return conversation.assigned_agent_id === profile.id;
    }

    return false;
  }

  async assertAccess(profile: Profile, conversationId: string): Promise<void> {
    const allowed = await this.canAccessConversation(profile, conversationId);
    if (!allowed) {
      throw new ForbiddenException('Access denied to this conversation');
    }
  }
}
