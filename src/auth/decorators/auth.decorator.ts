import { applyDecorators, UseGuards } from '@nestjs/common';
import { ValidRoles } from '../../users/enums/valid-roles.enum';
import { GqlAuthGuard } from '../guards/gql-auth.guard';
import { RolesGuard } from '../guards/roles.guard';
import { RoleProtected } from './roles.decorator';

/**
 * Protects a resolver. Without arguments it only requires a valid JWT;
 * with roles it also requires the user to have one of them.
 *
 * @example `@Auth()` any authenticated user
 * @example `@Auth(ValidRoles.superadmin)` superadmins only
 */
export function Auth(...roles: ValidRoles[]) {
  return applyDecorators(
    RoleProtected(...roles),
    UseGuards(GqlAuthGuard, RolesGuard),
  );
}
