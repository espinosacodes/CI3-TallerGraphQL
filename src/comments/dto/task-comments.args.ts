import { ArgsType, Field, ID } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';
import { PaginationArgs } from '../../common/dto/pagination.args';

/** Arguments of the root `comments` query (see ProjectTasksArgs for why). */
@ArgsType()
export class TaskCommentsArgs extends PaginationArgs {
  @Field(() => ID)
  @IsUUID()
  taskId: string;
}
