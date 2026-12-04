import { Parent, ResolveField, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { isSuperadmin } from '../users/utils/is-superadmin';
import { Project } from './entities/project.entity';
import { ProjectsService } from './projects.service';

/** Adds `User.projects` to the schema from the projects module. */
@Resolver(() => User)
export class UserProjectsResolver {
  constructor(private readonly projectsService: ProjectsService) {}

  /**
   * Projects owned by this user. Visible to the owner and to superadmins; for
   * anyone else the list is empty so nobody can browse other users' projects.
   */
  @ResolveField(() => [Project], {
    description: 'Visible to the owner and to superadmins',
  })
  projects(
    @Parent() user: User,
    @CurrentUser({ optional: true }) viewer?: User,
  ): Promise<Project[]> {
    if (!viewer || (!isSuperadmin(viewer) && viewer.id !== user.id)) {
      return Promise.resolve([]);
    }
    return this.projectsService.findByOwner(user.id);
  }
}
