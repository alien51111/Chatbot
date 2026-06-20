import { NestFactory } from '@nestjs/core';
import { RequestMethod, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { setupSwagger } from './config/swagger.config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    rawBody: true,
  });

  const config = app.get(ConfigService);
  const corsOrigin =
    config.get<string>('CORS_ORIGIN') ??
    config.get<string>('CLIENT_ORIGIN') ??
    'http://localhost:3000';

  app.enableCors({
    origin: corsOrigin.split(',').map((o) => o.trim()),
    credentials: true,
  });

  app.setGlobalPrefix('api/v1', {
    exclude: [
      { path: 'health', method: RequestMethod.GET },
      { path: 'webhooks/*path', method: RequestMethod.ALL },
    ],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  setupSwagger(app);

  const port = Number(config.get('PORT', 3001));
  await app.listen(port);
  console.log(
    JSON.stringify({
      level: 'info',
      msg: `API listening on port ${port}`,
      docs: `http://localhost:${port}/api/docs`,
      version: 'v1',
    }),
  );
}

bootstrap();
