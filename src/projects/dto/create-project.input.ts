import { Field, InputType } from '@nestjs/graphql';
import {
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ProjectStatus } from '../enums/project-status.enum';

@InputType()
export class CreateProjectInput {
  @Field()
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  name: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @Field(() => ProjectStatus, { nullable: true })
  @IsOptional()
  @IsEnum(ProjectStatus)
  status?: ProjectStatus;

  @Field({ nullable: true, description: 'ISO date (YYYY-MM-DD)' })
  @IsOptional()
  @IsISO8601(
    { strict: true },
    { message: 'startDate must be an ISO date (YYYY-MM-DD)' },
  )
  startDate?: string;

  @Field({
    nullable: true,
    description: 'ISO date (YYYY-MM-DD). Cannot be before startDate.',
  })
  @IsOptional()
  @IsISO8601(
    { strict: true },
    { message: 'endDate must be an ISO date (YYYY-MM-DD)' },
  )
  endDate?: string;
}
