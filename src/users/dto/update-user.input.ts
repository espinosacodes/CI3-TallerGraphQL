import { Field, InputType, PartialType } from '@nestjs/graphql';
import { IsBoolean, IsOptional } from 'class-validator';
import { CreateUserInput } from './create-user.input';

/** Every field is optional; only the ones sent are changed. */
@InputType()
export class UpdateUserInput extends PartialType(CreateUserInput) {
  @Field({ nullable: true, description: 'Inactive users cannot log in' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
