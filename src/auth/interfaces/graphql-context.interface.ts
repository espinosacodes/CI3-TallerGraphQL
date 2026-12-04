import { Request } from 'express';
import { User } from '../../users/entities/user.entity';

/** Request augmented by passport once the JWT has been validated. */
export interface AuthenticatedRequest extends Request {
  user?: User;
}

/** GraphQL context built in `GraphQLModule.forRoot`. */
export interface GraphqlContext {
  req: AuthenticatedRequest;
}
