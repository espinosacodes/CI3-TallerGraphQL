import { Field, ID, InputType } from '@nestjs/graphql';
import {
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { TaskPriority, TaskStatus } from '../enums/task-status.enum';

@InputType()
export class CreateTaskInput {
  @Field(() => ID, { description: 'Project the task belongs to' })
  @IsUUID()
  projectId: string;

  @Field()
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  title: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @Field(() => TaskStatus, { nullable: true })
  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @Field(() => TaskPriority, { nullable: true })
  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @Field({ nullable: true, description: 'ISO date (YYYY-MM-DD)' })
  @IsOptional()
  @IsISO8601(
    { strict: true },
    { message: 'dueDate must be an ISO date (YYYY-MM-DD)' },
  )
  dueDate?: string;

  @Field(() => ID, {
    nullable: true,
    description: 'User the task is assigned to',
  })
  @IsOptional()
  @IsUUID()
  assigneeId?: string;
}
