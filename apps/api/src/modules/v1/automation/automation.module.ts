import { Module } from '@nestjs/common';
import { ConversationsModule } from '../../../conversations/conversations.module';
import { IntegrationsModule } from '../integrations/integrations.module';
import { AutomationController } from './automation.controller';
import { AutomationService } from './automation.service';
import { FlowGraphBuilder } from './builder/flow-graph.builder';
import { FlowValidatorService } from './validation/flow-validator.service';
import { ConditionEvaluatorService } from './engine/condition-evaluator.service';
import { ChatPresenterService } from './presentation/chat-presenter.service';
import { FlowSessionService } from './engine/flow-session.service';
import { FlowOutboundService } from './engine/flow-outbound.service';
import { FlowEngineService } from './engine/flow-engine.service';
import { FlowRouterService } from './engine/flow-router.service';
import { QualificationWriterService } from './qualifications/qualification-writer.service';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [ConversationsModule, IntegrationsModule, NotificationsModule],
  controllers: [AutomationController],
  providers: [
    AutomationService,
    FlowGraphBuilder,
    FlowValidatorService,
    ConditionEvaluatorService,
    ChatPresenterService,
    FlowSessionService,
    FlowOutboundService,
    FlowEngineService,
    FlowRouterService,
    QualificationWriterService,
  ],
  exports: [AutomationService, FlowRouterService],
})
export class AutomationModule {}
