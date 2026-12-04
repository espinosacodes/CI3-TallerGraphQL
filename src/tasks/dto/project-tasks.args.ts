import { ArgsType, Field, ID } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';
import { TasksFilterArgs } from './tasks-filter.args';

/**
 * Arguments of the root `tasks` query. The project id lives in the same
 * ArgsType as the filters because the global ValidationPipe rejects unknown
 * properties when several `@Args()` share one arguments object.
 */
@ArgsType()
export class ProjectTasksArgs extends TasksFilterArgs {
  @Field(() => ID)
  @IsUUID()
  projectId: string;
}
