import { User } from '../entities/user.entity';
import { ValidRoles } from '../enums/valid-roles.enum';

export const isSuperadmin = (user: User): boolean =>
  user.role === ValidRoles.superadmin;
