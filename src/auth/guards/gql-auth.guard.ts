import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { AuthGuard } from '@nestjs/passport';
import { GraphqlContext } from '../interfaces/graphql-context.interface';

/**
 * Passport JWT guard adapted to GraphQL: passport expects an HTTP request,
 * so we hand it the request stored in the GraphQL context.
 */
@Injectable()
export class GqlAuthGuard extends AuthGuard('jwt') {
  getRequest(context: ExecutionContext) {
    return GqlExecutionContext.create(context).getContext<GraphqlContext>().req;
  }

  handleRequest<TUser>(
    error: unknown,
    user: TUser | false,
    info?: Error,
  ): TUser {
    if (error) throw error;
    if (!user) {
      throw new UnauthorizedException(
        info?.name === 'TokenExpiredError'
          ? 'Token expired, please log in again'
          : 'You must be authenticated (send Authorization: Bearer <token>)',
      );
    }
    return user;
  }
}
