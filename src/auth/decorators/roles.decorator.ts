import { SetMetadata } from '@nestjs/common';
import { ValidRoles } from '../../users/enums/valid-roles.enum';

export const META_ROLES = 'roles';

/** Stores the roles allowed to run a resolver; read by `RolesGuard`. */
export const RoleProtected = (...roles: ValidRoles[]) =>
  SetMetadata(META_ROLES, roles);
