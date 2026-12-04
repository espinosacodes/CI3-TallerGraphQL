import { ParseUUIDPipe } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { DeleteResult } from '../common/dto/delete-result.type';
import { User } from '../users/entities/user.entity';
import { CreateTaskInput } from './dto/create-task.input';
import { ProjectTasksArgs } from './dto/project-tasks.args';
import { TasksFilterArgs } from './dto/tasks-filter.args';
import { UpdateTaskInput } from './dto/update-task.input';
import { Task } from './entities/task.entity';
import { TasksService } from './tasks.service';

@Resolver(() => Task)
@Auth()
export class TasksResolver {
  constructor(private readonly tasksService: TasksService) {}

  @Query(() => [Task], {
    description: 'Tasks of a project you own (any project for a superadmin)',
  })
  tasks(
    @Args() { projectId, ...filter }: ProjectTasksArgs,
    @CurrentUser() user: User,
  ): Promise<Task[]> {
    return this.tasksService.findByProject(projectId, user, filter);
  }

  @Query(() => [Task], { description: 'Tasks assigned to the current user' })
  myTasks(
    @Args() filter: TasksFilterArgs,
    @CurrentUser() user: User,
  ): Promise<Task[]> {
    return this.tasksService.findAssignedTo(user, filter);
  }

  @Query(() => Task)
  task(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ): Promise<Task> {
    return this.tasksService.findOne(id, user);
  }

  @Mutation(() => Task, { description: 'Project owner or superadmin' })
  createTask(
    @Args('input') input: CreateTaskInput,
    @CurrentUser() user: User,
  ): Promise<Task> {
    return this.tasksService.create(input, user);
  }

  @Mutation(() => Task, {
    description:
      'Project owner or superadmin; the assignee may change only the status',
  })
  updateTask(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @Args('input') input: UpdateTaskInput,
    @CurrentUser() user: User,
  ): Promise<Task> {
    return this.tasksService.update(id, input, user);
  }

  @Mutation(() => DeleteResult, { description: 'Project owner or superadmin' })
  async removeTask(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ): Promise<DeleteResult> {
    return { id: await this.tasksService.remove(id, user), deleted: true };
  }
}
