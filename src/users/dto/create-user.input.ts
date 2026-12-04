import { Field, InputType } from '@nestjs/graphql';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ValidRoles } from '../enums/valid-roles.enum';

/** Password policy shared by signup and user management. */
export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,32}$/;
export const PASSWORD_MESSAGE =
  'password must be 8 to 32 characters and contain an uppercase letter, a lowercase letter and a number';

/** Input used by a superadmin to create a user with any role. */
@InputType()
export class CreateUserInput {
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

  @Field(() => ValidRoles, { nullable: true, defaultValue: ValidRoles.user })
  @IsOptional()
  @IsEnum(ValidRoles)
  role?: ValidRoles;
}
