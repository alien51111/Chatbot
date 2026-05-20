import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SupabaseService } from '../../config/supabase.service';
import { UserRole } from '../constants/roles';
import {
  IS_PUBLIC_KEY,
  ROLES_KEY,
  SKIP_PROFILE_KEY,
} from '../decorators/roles.decorator';
import { Profile } from '../types/profile.types';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly supabase: SupabaseService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const skipProfile = this.reflector.getAllAndOverride<boolean>(
      SKIP_PROFILE_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (skipProfile) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user?.id) {
      throw new UnauthorizedException('Authentication required');
    }

    const { data: profile, error } = await this.supabase.client
      .from('profiles')
      .select('id, email, full_name, role, region, is_active')
      .eq('id', user.id)
      .single();

    if (error || !profile) {
      throw new ForbiddenException('Profile not found');
    }

    if (!profile.is_active) {
      throw new ForbiddenException('Account is deactivated');
    }

    request.profile = profile as Profile;

    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (requiredRoles?.length && !requiredRoles.includes(profile.role)) {
      throw new ForbiddenException('Insufficient permissions');
    }

    return true;
  }
}
