import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { User } from '../users/entities/user.entity';
import { ValidRoles } from '../users/enums/valid-roles.enum';
import { UsersService } from '../users/users.service';
import { AuthResponse } from './dto/auth-response.type';
import { LoginInput } from './dto/login.input';
import { SignupInput } from './dto/signup.input';
import { JwtPayload } from './interfaces/jwt-payload.interface';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async signup(input: SignupInput): Promise<AuthResponse> {
    const user = await this.usersService.create({
      ...input,
      role: ValidRoles.user,
    });
    return this.buildResponse(user);
  }

  async login({ email, password }: LoginInput): Promise<AuthResponse> {
    const user = await this.usersService.findByEmailWithPassword(email);
    // Same message for both cases so attackers cannot enumerate emails.
    if (!user || !bcrypt.compareSync(password, user.password!)) {
      throw new UnauthorizedException('Email or password incorrect');
    }
    if (!user.isActive) throw new UnauthorizedException('User is inactive');

    delete user.password;
    return this.buildResponse(user);
  }

  /** Issues a fresh token for an already authenticated user. */
  revalidate(user: User): AuthResponse {
    return this.buildResponse(user);
  }

  private buildResponse(user: User): AuthResponse {
    const payload: JwtPayload = { sub: user.id, email: user.email };
    return { token: this.jwtService.sign(payload), user };
  }
}
