import { Field, ObjectType } from '@nestjs/graphql';
import { User } from '../../users/entities/user.entity';

@ObjectType({ description: 'Returned by signup, login and revalidateToken' })
export class AuthResponse {
  @Field({ description: 'JWT to send as `Authorization: Bearer <token>`' })
  token: string;

  @Field(() => User)
  user: User;
}
