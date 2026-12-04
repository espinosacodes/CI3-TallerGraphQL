import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { PaginationArgs } from '../common/dto/pagination.args';
import { handleDatabaseError } from '../common/errors/database-error.handler';
import { CreateUserInput } from './dto/create-user.input';
import { UpdateUserInput } from './dto/update-user.input';
import { User } from './entities/user.entity';
import { ValidRoles } from './enums/valid-roles.enum';

const BCRYPT_ROUNDS = 10;

@Injectable()
export class UsersService implements OnApplicationBootstrap {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly configService: ConfigService,
  ) {}

  /** Makes sure there is always one superadmin to bootstrap the system. */
  async onApplicationBootstrap(): Promise<void> {
    const email = this.configService.get<string>('SUPERADMIN_EMAIL');
    const password = this.configService.get<string>('SUPERADMIN_PASSWORD');
    if (!email || !password) return;

    const exists = await this.userRepository.existsBy({
      email: email.toLowerCase().trim(),
    });
    if (exists) return;

    await this.create({
      email,
      password,
      fullName:
        this.configService.get<string>('SUPERADMIN_FULL_NAME') ?? 'Super Admin',
      role: ValidRoles.superadmin,
    });
    this.logger.log(`Superadmin ${email} created`);
  }

  async create(input: CreateUserInput): Promise<User> {
    const { password, ...details } = input;
    try {
      const user = this.userRepository.create({
        ...details,
        password: bcrypt.hashSync(password, BCRYPT_ROUNDS),
      });
      await this.userRepository.save(user);
      delete user.password;
      return user;
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  findAll({ limit, offset }: PaginationArgs): Promise<User[]> {
    return this.userRepository.find({
      take: limit,
      skip: offset,
      order: { createdAt: 'ASC' },
    });
  }

  async findOne(id: string): Promise<User> {
    const user = await this.userRepository.findOneBy({ id });
    if (!user) throw new NotFoundException(`User with id ${id} not found`);
    return user;
  }

  /** Includes the password hash; only used by the login flow. */
  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { email: email.toLowerCase().trim() },
      select: {
        id: true,
        email: true,
        password: true,
        fullName: true,
        isActive: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async update(id: string, input: UpdateUserInput, actor: User): Promise<User> {
    if (id === actor.id && input.role && input.role !== actor.role) {
      throw new BadRequestException('You cannot change your own role');
    }
    if (id === actor.id && input.isActive === false) {
      throw new BadRequestException('You cannot deactivate your own account');
    }

    const user = await this.findOne(id);
    const { password, ...details } = input;
    Object.assign(user, details);
    if (password) user.password = bcrypt.hashSync(password, BCRYPT_ROUNDS);

    try {
      await this.userRepository.save(user);
      delete user.password;
      return user;
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async remove(id: string, actor: User): Promise<string> {
    if (id === actor.id) {
      throw new BadRequestException('You cannot delete your own account');
    }
    const user = await this.findOne(id);
    await this.userRepository.remove(user);
    return id;
  }
}
