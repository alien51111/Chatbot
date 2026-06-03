import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Vitas Chatbot Platform API')
    .setDescription(
      'Multi-tenant SaaS API for WhatsApp, Facebook Messenger, and Instagram chatbot operations, automation, and AI workflows.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Supabase access token',
      },
      'access-token',
    )
    .addTag('Auth', 'Authentication and session management')
    .addTag('Companies', 'Organizations and workspaces')
    .addTag('Users', 'Agents, roles, and permissions')
    .addTag('Channels', 'WhatsApp, Messenger, Instagram integrations')
    .addTag('Conversations', 'Inbox and conversation lifecycle')
    .addTag('Messages', 'Message operations')
    .addTag('Contacts', 'Customer contact directory')
    .addTag('Automation', 'Workflow automation flows')
    .addTag('AI', 'AI automation and chatbot configuration')
    .addTag('Notifications', 'Agent and system notifications')
    .addTag('Analytics', 'Reports and metrics')
    .addTag('Templates', 'Canned replies and message templates')
    .addTag('Uploads', 'Media and file uploads')
    .addTag('Notes', 'Internal conversation notes')
    .addTag('Leads', 'Loan qualification leads')
    .addTag('Tickets', 'Support tickets')
    .addTag('Settings', 'General, notifications, and AI workspace settings')
    .addTag('Realtime', 'Socket.IO event contracts')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
  });
}
