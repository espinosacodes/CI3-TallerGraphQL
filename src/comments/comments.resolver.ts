import { ParseUUIDPipe } from '@nestjs/common';
import {
  Args,
  ID,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { DeleteResult } from '../common/dto/delete-result.type';
import { User } from '../users/entities/user.entity';
import { CommentsService } from './comments.service';
import { CreateCommentInput } from './dto/create-comment.input';
import { ReactionSummary } from './dto/reaction-summary.type';
import { TaskCommentsArgs } from './dto/task-comments.args';
import { ToggleReactionInput } from './dto/toggle-reaction.input';
import { UpdateCommentInput } from './dto/update-comment.input';
import { Comment } from './entities/comment.entity';
import { Reaction } from './entities/reaction.entity';

@Resolver(() => Comment)
@Auth()
export class CommentsResolver {
  constructor(private readonly commentsService: CommentsService) {}

  @Query(() => [Comment], { description: 'Comments of a task you can see' })
  comments(
    @Args() { taskId, ...pagination }: TaskCommentsArgs,
    @CurrentUser() user: User,
  ): Promise<Comment[]> {
    return this.commentsService.findByTask(taskId, user, pagination);
  }

  @Query(() => Comment)
  comment(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ): Promise<Comment> {
    return this.commentsService.findOne(id, user);
  }

  @Mutation(() => Comment)
  createComment(
    @Args('input') input: CreateCommentInput,
    @CurrentUser() user: User,
  ): Promise<Comment> {
    return this.commentsService.create(input, user);
  }

  @Mutation(() => Comment, { description: 'Author only' })
  updateComment(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @Args('input') input: UpdateCommentInput,
    @CurrentUser() user: User,
  ): Promise<Comment> {
    return this.commentsService.update(id, input, user);
  }

  @Mutation(() => DeleteResult, { description: 'Author or superadmin' })
  async removeComment(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ): Promise<DeleteResult> {
    return { id: await this.commentsService.remove(id, user), deleted: true };
  }

  @Mutation(() => Comment, {
    description: 'Adds the reaction, or removes it if you already left it',
  })
  toggleReaction(
    @Args('input') input: ToggleReactionInput,
    @CurrentUser() user: User,
  ): Promise<Comment> {
    return this.commentsService.toggleReaction(input, user);
  }

  @ResolveField(() => [ReactionSummary], {
    description: 'Reaction counts grouped by type',
  })
  reactionSummary(
    @Parent() comment: Comment,
    @CurrentUser() user: User,
  ): Promise<ReactionSummary[]> {
    return this.commentsService.reactionSummary(comment.id, user);
  }

  @ResolveField(() => [Reaction], {
    description: 'Every individual reaction with its user',
  })
  reactions(@Parent() comment: Comment): Promise<Reaction[]> {
    return this.commentsService.findReactions(comment.id);
  }
}
