import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtService } from './jwt.service';
import { RefreshTokenService } from './refresh-token.service';
import { TokenRevocationService } from './token-revocation.service';

@Module({
  controllers: [AuthController],
  providers: [AuthService, JwtService, RefreshTokenService, TokenRevocationService],
  exports: [AuthService, JwtService, RefreshTokenService, TokenRevocationService],
})
export class AuthModule {}
