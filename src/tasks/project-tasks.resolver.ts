import { Args, Int, Parent, ResolveField, Resolver } from '@nestjs/graphql';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Project } from '../projects/entities/project.entity';
import { ProjectsService } from '../projects/projects.service';
import { User } from '../users/entities/user.entity';
import { TasksFilterArgs } from './dto/tasks-filter.args';
import { Task } from './entities/task.entity';
import { TaskStatus } from './enums/task-status.enum';

/**
 * Adds `Project.tasks` and `Project.taskCount` to the schema. They are only
 * resolved when the client asks for them, which is one of the main wins over
 * the REST version (no over-fetching).
 *
 * A project can also be reached by an assignee through `myTasks { project }`,
 * so users who do not manage the project only see the tasks assigned to them.
 */
@Resolver(() => Project)
export class ProjectTasksResolver {
  constructor(
    @InjectRepository(Task)
    private readonly taskRepository: Repository<Task>,
    private readonly projectsService: ProjectsService,
  ) {}

  @ResolveField(() => [Task])
  async tasks(
    @Parent() project: Project,
    @Args() { limit, offset, status, priority }: TasksFilterArgs,
    @CurrentUser() viewer: User,
  ): Promise<Task[]> {
    const tasks = await this.taskRepository.find({
      where: {
        ...this.visibleTasks(project, viewer),
        ...(status ? { status } : {}),
        ...(priority ? { priority } : {}),
      },
      relations: { assignee: true },
      take: limit,
      skip: offset,
      order: { createdAt: 'ASC' },
    });
    return tasks.map((task) => Object.assign(task, { project }));
  }

  @ResolveField(() => Int, {
    description: 'Number of visible tasks, optionally by status',
  })
  taskCount(
    @Parent() project: Project,
    @CurrentUser() viewer: User,
    @Args('status', { type: () => TaskStatus, nullable: true })
    status?: TaskStatus,
  ): Promise<number> {
    return this.taskRepository.countBy({
      ...this.visibleTasks(project, viewer),
      ...(status ? { status } : {}),
    });
  }

  private visibleTasks(project: Project, viewer: User): FindOptionsWhere<Task> {
    const where: FindOptionsWhere<Task> = { project: { id: project.id } };
    if (!this.projectsService.canManage(project, viewer)) {
      where.assignee = { id: viewer.id };
    }
    return where;
  }
}
