import { Field, Int, ObjectType } from '@nestjs/graphql';
import { ReactionType } from '../enums/reaction-type.enum';

/** Aggregated count of one reaction type on a comment. */
@ObjectType()
export class ReactionSummary {
  @Field(() => ReactionType)
  type: ReactionType;

  @Field(() => Int)
  count: number;

  @Field({ description: 'Whether the current user left this reaction' })
  reactedByMe: boolean;
}
