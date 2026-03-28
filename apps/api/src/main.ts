import 'dotenv/config'; // Load environment variables from .env file
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
// 1. Import your custom Prisma client
import { prisma } from '@repo/database';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // --- DOCKER CONNECTION TEST ---
  try {
    console.log('⏳ Attempting to connect to Supabase...');
    await prisma.$connect();
    console.log('✅ SUCCESS: Connected to Supabase from inside Docker!');

    // Let's try to read from the database
    const users = await prisma.user.findMany();
    console.log(`📊 Found ${users.length} users in the database:`, users);
  } catch (error) {
    console.error('❌ ERROR: Could not connect to the database:', error);
  }
  // ------------------------------

  await app.listen(process.env.PORT || 3001);
}
void bootstrap();
