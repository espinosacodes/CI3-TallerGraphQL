import { Field, InputType } from '@nestjs/graphql';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

@InputType()
export class UpdateCommentInput {
  @Field()
  @IsString()
  @IsNotEmpty({ message: 'content should not be empty' })
  @MaxLength(1000)
  content: string;
}
