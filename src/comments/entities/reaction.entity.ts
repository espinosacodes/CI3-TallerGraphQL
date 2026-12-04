import { Field, ID, ObjectType } from '@nestjs/graphql';
import {
  CreateDateColumn,
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { ReactionType } from '../enums/reaction-type.enum';
import { Comment } from './comment.entity';

/** A user can leave each reaction type at most once per comment. */
@Entity({ name: 'reactions' })
@Unique(['comment', 'user', 'type'])
@ObjectType()
export class Reaction {
  @PrimaryGeneratedColumn('uuid')
  @Field(() => ID)
  id: string;

  @Column({ type: 'enum', enum: ReactionType })
  @Field(() => ReactionType)
  type: ReactionType;

  @ManyToOne(() => Comment, (comment) => comment.reactions, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  comment: Comment;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @Field(() => User)
  user: User;

  @CreateDateColumn({ type: 'timestamptz' })
  @Field()
  createdAt: Date;
}
