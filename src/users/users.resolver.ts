import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { ParseUUIDPipe } from '@nestjs/common';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { DeleteResult } from '../common/dto/delete-result.type';
import { PaginationArgs } from '../common/dto/pagination.args';
import { CreateUserInput } from './dto/create-user.input';
import { UpdateUserInput } from './dto/update-user.input';
import { User } from './entities/user.entity';
import { ValidRoles } from './enums/valid-roles.enum';
import { UsersService } from './users.service';

@Resolver(() => User)
export class UsersResolver {
  constructor(private readonly usersService: UsersService) {}

  @Query(() => [User], { description: 'Any authenticated user can list users' })
  @Auth()
  users(@Args() pagination: PaginationArgs): Promise<User[]> {
    return this.usersService.findAll(pagination);
  }

  @Query(() => User, { description: 'Any authenticated user can read a user' })
  @Auth()
  user(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
  ): Promise<User> {
    return this.usersService.findOne(id);
  }

  @Mutation(() => User, { description: 'Superadmin only' })
  @Auth(ValidRoles.superadmin)
  createUser(@Args('input') input: CreateUserInput): Promise<User> {
    return this.usersService.create(input);
  }

  @Mutation(() => User, { description: 'Superadmin only' })
  @Auth(ValidRoles.superadmin)
  updateUser(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @Args('input') input: UpdateUserInput,
    @CurrentUser() actor: User,
  ): Promise<User> {
    return this.usersService.update(id, input, actor);
  }

  @Mutation(() => DeleteResult, {
    description:
      'Superadmin only. Also deletes the projects owned by the user.',
  })
  @Auth(ValidRoles.superadmin)
  async removeUser(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @CurrentUser() actor: User,
  ): Promise<DeleteResult> {
    return { id: await this.usersService.remove(id, actor), deleted: true };
  }
}
