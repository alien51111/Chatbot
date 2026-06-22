import './config/env.bootstrap';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AuthGuard } from './common/guards/auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';
import { CommonModule } from './common/common.module';
import { AuthModule } from './auth/auth.module';
import { SupabaseModule } from './config/supabase.module';
import { RedisModule } from './config/redis.module';
import { RedisThrottlerStorageService } from './config/redis-throttler-storage.service';
import { isRedisEnabled } from './config/is-redis-enabled.util';
import { PlatformConfigModule } from './config/platform-config.module';
import { WebhooksModule } from './webhooks/webhooks.module';
import { QueuesModule } from './queues/queues.module';
import { WorkersModule } from './queues/workers.module';
import { SocketModule } from './socket/socket.module';
import { V1Module } from './modules/v1/v1.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule, RedisModule],
      inject: [ConfigService, RedisThrottlerStorageService],
      useFactory: (
        config: ConfigService,
        storage: RedisThrottlerStorageService,
      ) => ({
        throttlers: [
          {
            name: 'default',
            ttl: 60000,
            limit: 120,
          },
        ],
        ...(isRedisEnabled(config) ? { storage } : {}),
      }),
    }),
    SupabaseModule,
    RedisModule,
    PlatformConfigModule,
    AuthModule,
    CommonModule,
    QueuesModule,
    WorkersModule,
    SocketModule,
    V1Module,
    WebhooksModule,
  ],
  controllers: [AppController],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
