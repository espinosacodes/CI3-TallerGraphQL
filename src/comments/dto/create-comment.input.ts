import { Field, ID, InputType } from '@nestjs/graphql';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

@InputType()
export class CreateCommentInput {
  @Field(() => ID)
  @IsUUID()
  taskId: string;

  @Field()
  @IsString()
  @IsNotEmpty({ message: 'content should not be empty' })
  @MaxLength(1000)
  content: string;
}
