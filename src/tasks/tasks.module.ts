import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectsModule } from '../projects/projects.module';
import { UsersModule } from '../users/users.module';
import { Task } from './entities/task.entity';
import { ProjectTasksResolver } from './project-tasks.resolver';
import { TasksResolver } from './tasks.resolver';
import { TasksService } from './tasks.service';

@Module({
  imports: [TypeOrmModule.forFeature([Task]), ProjectsModule, UsersModule],
  providers: [TasksResolver, ProjectTasksResolver, TasksService],
  exports: [TasksService],
})
export class TasksModule {}
