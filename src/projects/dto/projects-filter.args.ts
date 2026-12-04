import { ArgsType, Field, ID } from '@nestjs/graphql';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { PaginationArgs } from '../../common/dto/pagination.args';
import { ProjectStatus } from '../enums/project-status.enum';

@ArgsType()
export class ProjectsFilterArgs extends PaginationArgs {
  @Field(() => ProjectStatus, { nullable: true })
  @IsOptional()
  @IsEnum(ProjectStatus)
  status?: ProjectStatus;

  @Field({ nullable: true, description: 'Case-insensitive match on the name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @Field(() => ID, {
    nullable: true,
    description: 'Superadmin only: filter by owner. Ignored for regular users.',
  })
  @IsOptional()
  @IsUUID()
  ownerId?: string;
}
