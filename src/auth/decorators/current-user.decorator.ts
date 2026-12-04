import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { User } from '../../users/entities/user.entity';
import { GraphqlContext } from '../interfaces/graphql-context.interface';

interface CurrentUserOptions {
  /** When true, returns `undefined` instead of failing for anonymous calls. */
  optional?: boolean;
}

/** Injects the user loaded by `JwtStrategy` into a resolver argument. */
export const CurrentUser = createParamDecorator(
  (
    options: CurrentUserOptions | undefined,
    context: ExecutionContext,
  ): User | undefined => {
    const { user } =
      GqlExecutionContext.create(context).getContext<GraphqlContext>().req;
    if (!user && !options?.optional) {
      throw new UnauthorizedException('You must be authenticated');
    }
    return user;
  },
);
