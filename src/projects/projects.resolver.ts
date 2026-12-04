import { ParseUUIDPipe } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { DeleteResult } from '../common/dto/delete-result.type';
import { User } from '../users/entities/user.entity';
import { CreateProjectInput } from './dto/create-project.input';
import { ProjectsFilterArgs } from './dto/projects-filter.args';
import { UpdateProjectInput } from './dto/update-project.input';
import { Project } from './entities/project.entity';
import { ProjectsService } from './projects.service';

/** Every operation requires a JWT. Ownership is enforced in the service. */
@Resolver(() => Project)
@Auth()
export class ProjectsResolver {
  constructor(private readonly projectsService: ProjectsService) {}

  @Query(() => [Project], {
    description: 'Own projects, or every project for a superadmin',
  })
  projects(
    @Args() filter: ProjectsFilterArgs,
    @CurrentUser() user: User,
  ): Promise<Project[]> {
    return this.projectsService.findAll(user, filter);
  }

  @Query(() => Project)
  project(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ): Promise<Project> {
    return this.projectsService.findOne(id, user);
  }

  @Mutation(() => Project)
  createProject(
    @Args('input') input: CreateProjectInput,
    @CurrentUser() user: User,
    @Args('ownerId', {
      type: () => ID,
      nullable: true,
      description: 'Superadmin only: create the project for another user',
    })
    ownerId?: string,
  ): Promise<Project> {
    return this.projectsService.create(input, user, ownerId);
  }

  @Mutation(() => Project)
  updateProject(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @Args('input') input: UpdateProjectInput,
    @CurrentUser() user: User,
  ): Promise<Project> {
    return this.projectsService.update(id, input, user);
  }

  @Mutation(() => DeleteResult, {
    description: 'Also deletes the project tasks and their comments',
  })
  async removeProject(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ): Promise<DeleteResult> {
    return { id: await this.projectsService.remove(id, user), deleted: true };
  }
}
