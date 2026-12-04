import { ArgsType, Field, Int } from '@nestjs/graphql';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/** Offset based pagination shared by every list query. */
@ArgsType()
export class PaginationArgs {
  @Field(() => Int, { defaultValue: 20, description: 'Page size (1 to 100)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @Field(() => Int, { defaultValue: 0, description: 'Items to skip' })
  @IsOptional()
  @IsInt()
  @Min(0)
  offset = 0;
}
