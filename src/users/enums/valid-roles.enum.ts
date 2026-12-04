import { registerEnumType } from '@nestjs/graphql';

/** Roles supported by the API. */
export enum ValidRoles {
  superadmin = 'superadmin',
  user = 'user',
}

registerEnumType(ValidRoles, {
  name: 'ValidRoles',
  description:
    'superadmin manages users and every project; user manages only their own data',
});
