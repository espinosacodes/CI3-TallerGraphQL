import { Field, InputType } from '@nestjs/graphql';
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  PASSWORD_MESSAGE,
  PASSWORD_REGEX,
} from '../../users/dto/create-user.input';

/** Public self registration. New accounts always get the `user` role. */
@InputType()
export class SignupInput {
  @Field()
  @IsEmail({}, { message: 'email must be a valid email' })
  @MaxLength(120)
  email: string;

  @Field()
  @IsString()
  @Matches(PASSWORD_REGEX, { message: PASSWORD_MESSAGE })
  password: string;

  @Field()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  fullName: string;
}
