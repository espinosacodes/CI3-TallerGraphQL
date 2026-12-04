import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TasksModule } from '../tasks/tasks.module';
import { CommentsResolver } from './comments.resolver';
import { CommentsService } from './comments.service';
import { Comment } from './entities/comment.entity';
import { Reaction } from './entities/reaction.entity';
import { TaskCommentsResolver } from './task-comments.resolver';

@Module({
  imports: [TypeOrmModule.forFeature([Comment, Reaction]), TasksModule],
  providers: [CommentsResolver, TaskCommentsResolver, CommentsService],
})
export class CommentsModule {}
