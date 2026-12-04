import { Field, ID, ObjectType } from '@nestjs/graphql';
import {
  BeforeInsert,
  BeforeUpdate,
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ValidRoles } from '../enums/valid-roles.enum';
import { Project } from '../../projects/entities/project.entity';

@Entity({ name: 'users' })
@ObjectType({
  description: 'A registered user. The password is never exposed.',
})
export class User {
  @PrimaryGeneratedColumn('uuid')
  @Field(() => ID)
  id: string;

  @Column({ type: 'text', unique: true })
  @Field()
  email: string;

  /** Bcrypt hash. Not selected by default and not part of the schema. */
  @Column({ type: 'text', select: false })
  password?: string;

  @Column('text')
  @Field()
  fullName: string;

  @Column('bool', { default: true })
  @Field()
  isActive: boolean;

  @Column({ type: 'enum', enum: ValidRoles, default: ValidRoles.user })
  @Field(() => ValidRoles)
  role: ValidRoles;

  @CreateDateColumn({ type: 'timestamptz' })
  @Field()
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  @Field()
  updatedAt: Date;

  @OneToMany(() => Project, (project) => project.owner)
  projects?: Project[];

  @BeforeInsert()
  @BeforeUpdate()
  normalizeEmail(): void {
    if (this.email) this.email = this.email.toLowerCase().trim();
  }
}
