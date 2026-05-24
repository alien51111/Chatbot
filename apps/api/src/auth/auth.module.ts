import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtService } from './jwt.service';
import { RefreshTokenService } from './refresh-token.service';
import { TokenRevocationService } from './token-revocation.service';
import { InviteTokensService } from './invite-tokens.service';
import { EmailModule } from '../email/email.module';

@Module({
  imports: [EmailModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtService,
    RefreshTokenService,
    TokenRevocationService,
    InviteTokensService,
  ],
  exports: [AuthService, JwtService, RefreshTokenService, TokenRevocationService, InviteTokensService],
})
export class AuthModule {}
