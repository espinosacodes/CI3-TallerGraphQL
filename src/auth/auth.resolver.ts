import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { User } from '../users/entities/user.entity';
import { AuthService } from './auth.service';
import { Auth } from './decorators/auth.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import { AuthResponse } from './dto/auth-response.type';
import { LoginInput } from './dto/login.input';
import { SignupInput } from './dto/signup.input';

@Resolver()
export class AuthResolver {
  constructor(private readonly authService: AuthService) {}

  @Mutation(() => AuthResponse, {
    description: 'Public. Creates a regular user and returns a JWT.',
  })
  signup(@Args('input') input: SignupInput): Promise<AuthResponse> {
    return this.authService.signup(input);
  }

  @Mutation(() => AuthResponse, {
    description: 'Public. Returns a JWT for valid credentials.',
  })
  login(@Args('input') input: LoginInput): Promise<AuthResponse> {
    return this.authService.login(input);
  }

  @Query(() => User, { description: 'The user that owns the token' })
  @Auth()
  me(@CurrentUser() user: User): User {
    return user;
  }

  @Query(() => AuthResponse, {
    description: 'Returns a new token for the current user',
  })
  @Auth()
  revalidateToken(@CurrentUser() user: User): AuthResponse {
    return this.authService.revalidate(user);
  }
}
