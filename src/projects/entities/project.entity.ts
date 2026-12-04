import { Field, ID, ObjectType } from '@nestjs/graphql';
import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Task } from '../../tasks/entities/task.entity';
import { User } from '../../users/entities/user.entity';
import { ProjectStatus } from '../enums/project-status.enum';

/** Module 1: the main entity. Owned by a user and groups tasks (module 2). */
@Entity({ name: 'projects' })
@ObjectType()
export class Project {
  @PrimaryGeneratedColumn('uuid')
  @Field(() => ID)
  id: string;

  @Column('text')
  @Field()
  name: string;

  @Column({ type: 'text', nullable: true })
  @Field(() => String, { nullable: true })
  description: string | null;

  @Column({ type: 'enum', enum: ProjectStatus, default: ProjectStatus.PLANNED })
  @Field(() => ProjectStatus)
  status: ProjectStatus;

  @Column({ type: 'date', nullable: true })
  @Field(() => String, { nullable: true, description: 'ISO date (YYYY-MM-DD)' })
  startDate: string | null;

  @Column({ type: 'date', nullable: true })
  @Field(() => String, { nullable: true, description: 'ISO date (YYYY-MM-DD)' })
  endDate: string | null;

  @ManyToOne(() => User, (user) => user.projects, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @Field(() => User)
  owner: User;

  @OneToMany(() => Task, (task) => task.project)
  tasks?: Task[];

  @CreateDateColumn({ type: 'timestamptz' })
  @Field()
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  @Field()
  updatedAt: Date;
}
