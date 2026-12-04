import { Field, ID, InputType, OmitType, PartialType } from '@nestjs/graphql';
import { IsOptional, IsUUID } from 'class-validator';
import { CreateTaskInput } from './create-task.input';

/** A task cannot be moved to another project; every other field is optional. */
@InputType()
export class UpdateTaskInput extends PartialType(
  OmitType(CreateTaskInput, ['projectId', 'assigneeId'] as const),
) {
  @Field(() => ID, {
    nullable: true,
    description: 'Send null to unassign the task',
  })
  @IsOptional()
  @IsUUID()
  assigneeId?: string | null;
}
