import {
  Body,
  Controller,
  Get,
  Headers,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { ApiAuth } from '../common/decorators/api-auth.decorator';
import { CurrentProfile } from '../common/decorators/current-profile.decorator';
import { Public } from '../common/decorators/roles.decorator';
import { Profile } from '../common/types/profile.types';
import {
  AuthSessionResponseDto,
  AuthUserResponseDto,
  ForgotPasswordDto,
  LoginDto,
  LogoutDto,
  RefreshTokenDto,
  RegisterDto,
  ResetPasswordDto,
  SetPasswordDto,
  UpdatePasswordDto,
  UpdateProfileDto,
} from './dto/auth.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @ApiAuth()
  @Get('me')
  @ApiOperation({ summary: 'Get current authenticated user profile' })
  @ApiResponse({ status: 200, type: AuthUserResponseDto })
  getMe(@CurrentProfile() profile: Profile) {
    return this.authService.getMe(profile);
  }

  @ApiAuth()
  @Patch('profile')
  @ApiOperation({ summary: 'Update current user profile' })
  @ApiResponse({ status: 200, type: AuthUserResponseDto })
  updateProfile(@CurrentProfile() profile: Profile, @Body() dto: UpdateProfileDto) {
    return this.authService.updateProfile(profile, dto);
  }

  @ApiAuth()
  @Patch('password')
  @ApiOperation({ summary: 'Change current user password' })
  updatePassword(@CurrentProfile() profile: Profile, @Body() dto: UpdatePasswordDto) {
    return this.authService.updatePassword(profile, dto);
  }

  @Public()
  @Post('login')
  @Throttle({ default: { limit: 10, ttl: 900000 } })
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiResponse({ status: 201, type: AuthSessionResponseDto })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public()
  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 900000 } })
  @ApiOperation({ summary: 'Register a new agent account' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('logout')
  @ApiAuth()
  @ApiOperation({ summary: 'Logout and invalidate the current session' })
  logout(
    @Headers('authorization') authorization?: string,
    @Body() dto?: LogoutDto,
  ) {
    const token = authorization?.replace(/^Bearer\s+/i, '') ?? '';
    return this.authService.logout(token, dto?.refreshToken);
  }

  @Public()
  @Post('set-password')
  @Throttle({ default: { limit: 5, ttl: 900000 } })
  @ApiOperation({ summary: 'Set password from workspace invite link' })
  setPassword(@Body() dto: SetPasswordDto) {
    return this.authService.setPassword(dto);
  }

  @Public()
  @Post('forgot-password')
  @Throttle({ default: { limit: 5, ttl: 900000 } })
  @ApiOperation({ summary: 'Request a password reset email' })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Public()
  @Post('reset-password')
  @Throttle({ default: { limit: 5, ttl: 900000 } })
  @ApiOperation({ summary: 'Reset password using email recovery token' })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Public()
  @Post('refresh')
  @Throttle({ default: { limit: 20, ttl: 900000 } })
  @ApiOperation({ summary: 'Refresh access token' })
  @ApiResponse({ status: 201, type: AuthSessionResponseDto })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }
}
