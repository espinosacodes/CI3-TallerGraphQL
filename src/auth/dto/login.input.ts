import { Field, InputType } from '@nestjs/graphql';
import { IsEmail, IsString, MinLength } from 'class-validator';

@InputType()
export class LoginInput {
  @Field()
  @IsEmail({}, { message: 'email must be a valid email' })
  email: string;

  @Field()
  @IsString()
  @MinLength(1)
  password: string;
}
