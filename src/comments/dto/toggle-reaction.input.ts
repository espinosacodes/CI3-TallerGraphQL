import { Field, ID, InputType } from '@nestjs/graphql';
import { IsEnum, IsUUID } from 'class-validator';
import { ReactionType } from '../enums/reaction-type.enum';

@InputType()
export class ToggleReactionInput {
  @Field(() => ID)
  @IsUUID()
  commentId: string;

  @Field(() => ReactionType)
  @IsEnum(ReactionType)
  type: ReactionType;
}
