import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { ValidRoles } from '../../users/enums/valid-roles.enum';
import { META_ROLES } from '../decorators/roles.decorator';
import { GraphqlContext } from '../interfaces/graphql-context.interface';

/** Allows the call only when the authenticated user has one of the required roles. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<ValidRoles[] | undefined>(
      META_ROLES,
      [context.getHandler(), context.getClass()],
    );
    if (!roles || roles.length === 0) return true;

    const { user } =
      GqlExecutionContext.create(context).getContext<GraphqlContext>().req;
    if (!user) throw new UnauthorizedException('You must be authenticated');
    if (roles.includes(user.role)) return true;

    throw new ForbiddenException(
      `This operation requires one of these roles: ${roles.join(', ')}`,
    );
  }
}
