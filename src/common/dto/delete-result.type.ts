import { Field, ID, ObjectType } from '@nestjs/graphql';

/** Returned by every `remove*` mutation. */
@ObjectType()
export class DeleteResult {
  @Field(() => ID, { description: 'Id of the removed resource' })
  id: string;

  @Field()
  deleted: boolean;
}
