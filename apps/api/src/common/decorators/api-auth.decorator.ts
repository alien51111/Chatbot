import { applyDecorators } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';

export function ApiAuth() {
  return applyDecorators(
    ApiBearerAuth('access-token'),
    ApiHeader({
      name: 'X-Company-Id',
      required: false,
      description: 'Active workspace/company context for multi-tenant requests',
    }),
    ApiUnauthorizedResponse({ description: 'Missing or invalid access token' }),
    ApiForbiddenResponse({ description: 'Insufficient role or permissions' }),
  );
}
