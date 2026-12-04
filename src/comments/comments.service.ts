import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaginationArgs } from '../common/dto/pagination.args';
import { TasksService } from '../tasks/tasks.service';
import { User } from '../users/entities/user.entity';
import { isSuperadmin } from '../users/utils/is-superadmin';
import { CreateCommentInput } from './dto/create-comment.input';
import { ReactionSummary } from './dto/reaction-summary.type';
import { ToggleReactionInput } from './dto/toggle-reaction.input';
import { UpdateCommentInput } from './dto/update-comment.input';
import { Comment } from './entities/comment.entity';
import { Reaction } from './entities/reaction.entity';

/**
 * Anyone who can see a task (project owner, assignee, superadmin) can read
 * and write comments on it and react to them. Only the author edits a
 * comment; the author or a superadmin can delete it.
 */
@Injectable()
export class CommentsService {
  constructor(
    @InjectRepository(Comment)
    private readonly commentRepository: Repository<Comment>,
    @InjectRepository(Reaction)
    private readonly reactionRepository: Repository<Reaction>,
    private readonly tasksService: TasksService,
  ) {}

  async create(
    { taskId, content }: CreateCommentInput,
    user: User,
  ): Promise<Comment> {
    const task = await this.tasksService.findOne(taskId, user);
    const comment = this.commentRepository.create({
      content: content.trim(),
      task,
      author: user,
    });
    return this.commentRepository.save(comment);
  }

  async findByTask(
    taskId: string,
    user: User,
    { limit, offset }: PaginationArgs,
  ): Promise<Comment[]> {
    await this.tasksService.findOne(taskId, user);
    return this.findByTaskUnchecked(taskId, { limit, offset });
  }

  /** Used by `Task.comments`, where access to the task was already checked. */
  findByTaskUnchecked(
    taskId: string,
    { limit, offset }: PaginationArgs,
  ): Promise<Comment[]> {
    return this.commentRepository.find({
      where: { task: { id: taskId } },
      relations: {
        author: true,
        task: { project: { owner: true }, assignee: true },
      },
      take: limit,
      skip: offset,
      order: { createdAt: 'ASC' },
    });
  }

  async findOne(id: string, user: User): Promise<Comment> {
    const comment = await this.commentRepository.findOne({
      where: { id },
      relations: {
        author: true,
        task: { project: { owner: true }, assignee: true },
      },
    });
    if (!comment)
      throw new NotFoundException(`Comment with id ${id} not found`);
    if (!this.tasksService.canView(comment.task, user)) {
      throw new ForbiddenException('You do not have access to this comment');
    }
    return comment;
  }

  async update(
    id: string,
    { content }: UpdateCommentInput,
    user: User,
  ): Promise<Comment> {
    const comment = await this.findOne(id, user);
    if (comment.author.id !== user.id) {
      throw new ForbiddenException('You can only edit your own comments');
    }
    comment.content = content.trim();
    return this.commentRepository.save(comment);
  }

  async remove(id: string, user: User): Promise<string> {
    const comment = await this.findOne(id, user);
    if (comment.author.id !== user.id && !isSuperadmin(user)) {
      throw new ForbiddenException('You can only delete your own comments');
    }
    await this.commentRepository.remove(comment);
    return id;
  }

  /** Adds the reaction if the user has not left it yet, otherwise removes it. */
  async toggleReaction(
    { commentId, type }: ToggleReactionInput,
    user: User,
  ): Promise<Comment> {
    const comment = await this.findOne(commentId, user);
    const existing = await this.reactionRepository.findOneBy({
      comment: { id: commentId },
      user: { id: user.id },
      type,
    });

    if (existing) await this.reactionRepository.remove(existing);
    else
      await this.reactionRepository.save(
        this.reactionRepository.create({ comment, user, type }),
      );

    return comment;
  }

  async reactionSummary(
    commentId: string,
    viewer: User,
  ): Promise<ReactionSummary[]> {
    const rows = await this.reactionRepository
      .createQueryBuilder('reaction')
      .select('reaction.type', 'type')
      .addSelect('COUNT(*)::int', 'count')
      .addSelect('BOOL_OR(reaction.userId = :viewerId)', 'reactedByMe')
      .where('reaction.commentId = :commentId', { commentId })
      .setParameter('viewerId', viewer.id)
      .groupBy('reaction.type')
      .orderBy('reaction.type')
      .getRawMany<ReactionSummary>();
    return rows;
  }

  findReactions(commentId: string): Promise<Reaction[]> {
    return this.reactionRepository.find({
      where: { comment: { id: commentId } },
      relations: { user: true },
      order: { createdAt: 'ASC' },
    });
  }
}
