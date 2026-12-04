import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import { ProjectsService } from '../projects/projects.service';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { CreateTaskInput } from './dto/create-task.input';
import { TasksFilterArgs } from './dto/tasks-filter.args';
import { UpdateTaskInput } from './dto/update-task.input';
import { Task } from './entities/task.entity';

/**
 * Access rules:
 * - The project owner and superadmins manage every task of the project.
 * - The assignee can read the task and change only its `status`.
 */
@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task)
    private readonly taskRepository: Repository<Task>,
    private readonly projectsService: ProjectsService,
    private readonly usersService: UsersService,
  ) {}

  async create(input: CreateTaskInput, user: User): Promise<Task> {
    const { projectId, assigneeId, ...details } = input;
    const project = await this.projectsService.findOne(projectId, user);
    const assignee = assigneeId
      ? await this.usersService.findOne(assigneeId)
      : null;

    const task = this.taskRepository.create({ ...details, project, assignee });
    return this.taskRepository.save(task);
  }

  /** Tasks of a project the user manages. */
  async findByProject(
    projectId: string,
    user: User,
    filter: TasksFilterArgs,
  ): Promise<Task[]> {
    await this.projectsService.findOne(projectId, user);
    return this.find({ project: { id: projectId } }, filter);
  }

  /** Tasks assigned to the current user, across every project. */
  findAssignedTo(user: User, filter: TasksFilterArgs): Promise<Task[]> {
    return this.find({ assignee: { id: user.id } }, filter);
  }

  async findOne(id: string, user: User): Promise<Task> {
    const task = await this.taskRepository.findOne({
      where: { id },
      relations: { project: { owner: true }, assignee: true },
    });
    if (!task) throw new NotFoundException(`Task with id ${id} not found`);
    if (!this.canView(task, user)) {
      throw new ForbiddenException('You do not have access to this task');
    }
    return task;
  }

  async update(id: string, input: UpdateTaskInput, user: User): Promise<Task> {
    const task = await this.findOne(id, user);

    if (!this.projectsService.canManage(task.project, user)) {
      const changedFields = Object.keys(input).filter(
        (key) => input[key as keyof UpdateTaskInput] !== undefined,
      );
      if (changedFields.some((field) => field !== 'status')) {
        throw new ForbiddenException(
          'As the assignee you can only change the task status',
        );
      }
    }

    const { assigneeId, ...details } = input;
    Object.assign(task, details);
    if (assigneeId !== undefined) {
      task.assignee = assigneeId
        ? await this.usersService.findOne(assigneeId)
        : null;
    }
    return this.taskRepository.save(task);
  }

  async remove(id: string, user: User): Promise<string> {
    const task = await this.findOne(id, user);
    this.projectsService.assertCanManage(task.project, user);
    await this.taskRepository.remove(task);
    return id;
  }

  canView(task: Task, user: User): boolean {
    return (
      this.projectsService.canManage(task.project, user) ||
      task.assignee?.id === user.id
    );
  }

  private find(
    where: FindOptionsWhere<Task>,
    { limit, offset, status, priority }: TasksFilterArgs,
  ): Promise<Task[]> {
    return this.taskRepository.find({
      where: {
        ...where,
        ...(status ? { status } : {}),
        ...(priority ? { priority } : {}),
      },
      relations: { project: { owner: true }, assignee: true },
      take: limit,
      skip: offset,
      order: { createdAt: 'ASC' },
    });
  }
}
