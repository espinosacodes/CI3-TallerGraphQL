import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, ILike, Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { isSuperadmin } from '../users/utils/is-superadmin';
import { UsersService } from '../users/users.service';
import { CreateProjectInput } from './dto/create-project.input';
import { ProjectsFilterArgs } from './dto/projects-filter.args';
import { UpdateProjectInput } from './dto/update-project.input';
import { Project } from './entities/project.entity';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private readonly projectRepository: Repository<Project>,
    private readonly usersService: UsersService,
  ) {}

  /**
   * Superadmins may create a project on behalf of another user with `ownerId`;
   * everybody else always owns what they create.
   */
  async create(
    input: CreateProjectInput,
    user: User,
    ownerId?: string,
  ): Promise<Project> {
    this.assertValidDates(input.startDate, input.endDate);

    let owner = user;
    if (ownerId && ownerId !== user.id) {
      if (!isSuperadmin(user)) {
        throw new ForbiddenException(
          'Only a superadmin can create projects for other users',
        );
      }
      owner = await this.usersService.findOne(ownerId);
    }

    const project = this.projectRepository.create({ ...input, owner });
    return this.projectRepository.save(project);
  }

  /** Regular users only ever see their own projects; superadmins see all. */
  findAll(
    user: User,
    { limit, offset, status, search, ownerId }: ProjectsFilterArgs,
  ): Promise<Project[]> {
    const where: FindOptionsWhere<Project> = {};
    if (status) where.status = status;
    if (search) where.name = ILike(`%${search}%`);

    if (!isSuperadmin(user)) where.owner = { id: user.id };
    else if (ownerId) where.owner = { id: ownerId };

    return this.projectRepository.find({
      where,
      relations: { owner: true },
      take: limit,
      skip: offset,
      order: { createdAt: 'DESC' },
    });
  }

  findByOwner(ownerId: string): Promise<Project[]> {
    return this.projectRepository.find({
      where: { owner: { id: ownerId } },
      relations: { owner: true },
      order: { createdAt: 'DESC' },
    });
  }

  /** Loads a project and checks that `user` may manage it. */
  async findOne(id: string, user: User): Promise<Project> {
    const project = await this.projectRepository.findOne({
      where: { id },
      relations: { owner: true },
    });
    if (!project)
      throw new NotFoundException(`Project with id ${id} not found`);
    this.assertCanManage(project, user);
    return project;
  }

  async update(
    id: string,
    input: UpdateProjectInput,
    user: User,
  ): Promise<Project> {
    const project = await this.findOne(id, user);
    this.assertValidDates(
      input.startDate ?? project.startDate ?? undefined,
      input.endDate ?? project.endDate ?? undefined,
    );
    Object.assign(project, input);
    return this.projectRepository.save(project);
  }

  /** Tasks and their comments are removed by the ON DELETE CASCADE. */
  async remove(id: string, user: User): Promise<string> {
    const project = await this.findOne(id, user);
    await this.projectRepository.remove(project);
    return id;
  }

  canManage(project: Project, user: User): boolean {
    return isSuperadmin(user) || project.owner.id === user.id;
  }

  assertCanManage(project: Project, user: User): void {
    if (!this.canManage(project, user)) {
      throw new ForbiddenException('You can only manage your own projects');
    }
  }

  private assertValidDates(startDate?: string, endDate?: string): void {
    if (startDate && endDate && endDate < startDate) {
      throw new BadRequestException('endDate cannot be before startDate');
    }
  }
}
