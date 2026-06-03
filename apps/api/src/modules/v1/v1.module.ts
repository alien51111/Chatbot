import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { ConversationsModule } from '../../conversations/conversations.module';
import { MessagesModule } from '../../messages/messages.module';
import { LeadsModule } from '../../leads/leads.module';
import { TicketsModule } from '../../tickets/tickets.module';
import { CompaniesModule } from './companies/companies.module';
import { UsersModule } from './users/users.module';
import { ChannelsModule } from './channels/channels.module';
import { ContactsModule } from './contacts/contacts.module';
import { AutomationModule } from './automation/automation.module';
import { AiModule } from './ai/ai.module';
import { NotificationsModule } from './notifications/notifications.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { TemplatesModule } from './templates/templates.module';
import { UploadsModule } from './uploads/uploads.module';
import { NotesModule } from './notes/notes.module';
import { RealtimeModule } from './realtime/realtime.module';
import { SettingsModule } from './settings/settings.module';
import { IntegrationsModule } from './integrations/integrations.module';

@Module({
  imports: [
    AuthModule,
    CompaniesModule,
    SettingsModule,
    IntegrationsModule,
    UsersModule,
    ChannelsModule,
    ConversationsModule,
    MessagesModule,
    ContactsModule,
    AutomationModule,
    AiModule,
    NotificationsModule,
    AnalyticsModule,
    TemplatesModule,
    UploadsModule,
    NotesModule,
    LeadsModule,
    TicketsModule,
    RealtimeModule,
  ],
})
export class V1Module {}
