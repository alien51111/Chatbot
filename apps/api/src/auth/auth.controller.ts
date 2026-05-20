import { Body, Controller, Get, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { CurrentProfile } from '../common/decorators/current-profile.decorator';
import { Public } from '../common/decorators/roles.decorator';
import { Profile } from '../common/types/profile.types';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('me')
  getMe(@CurrentProfile() profile: Profile) {
    return this.authService.getMe(profile);
  }

  @Public()
  @Post('refresh')
  @Throttle({ default: { limit: 20, ttl: 900000 } })
  refresh(@Body('refreshToken') refreshToken: string) {
    return this.authService.refresh(refreshToken);
  }
}
