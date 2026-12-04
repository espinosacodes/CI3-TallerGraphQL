import { Args, Parent, ResolveField, Resolver } from '@nestjs/graphql';
import { PaginationArgs } from '../common/dto/pagination.args';
import { Task } from '../tasks/entities/task.entity';
import { CommentsService } from './comments.service';
import { Comment } from './entities/comment.entity';

/** Adds `Task.comments`. Tasks are only reachable after an access check. */
@Resolver(() => Task)
export class TaskCommentsResolver {
  constructor(private readonly commentsService: CommentsService) {}

  @ResolveField(() => [Comment])
  comments(
    @Parent() task: Task,
    @Args() pagination: PaginationArgs,
  ): Promise<Comment[]> {
    return this.commentsService.findByTaskUnchecked(task.id, pagination);
  }
}
