import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { join } from 'path';
import { AuthModule } from './auth/auth.module';
import { GraphqlContext } from './auth/interfaces/graphql-context.interface';
import { CommentsModule } from './comments/comments.module';
import { formatGraphqlError } from './common/errors/format-graphql-error';
import { HealthController } from './health.controller';
import { ProjectsModule } from './projects/projects.module';
import { TasksModule } from './tasks/tasks.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),

    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const ssl =
          config.get('DB_SSL') === 'true'
            ? { rejectUnauthorized: false }
            : false;
        const url = config.get<string>('DATABASE_URL');
        return {
          type: 'postgres' as const,
          ...(url
            ? { url }
            : {
                host: config.get<string>('DB_HOST', 'localhost'),
                port: Number(config.get<string>('DB_PORT', '5432')),
                database: config.get<string>('DB_NAME'),
                username: config.get<string>('DB_USERNAME'),
                password: config.get<string>('DB_PASSWORD'),
              }),
          ssl,
          autoLoadEntities: true,
          // Fine for a workshop; a real production app would use migrations.
          synchronize: true,
        };
      },
    }),

    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      driver: ApolloDriver,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        autoSchemaFile:
          config.get('NODE_ENV') === 'production'
            ? true
            : join(process.cwd(), 'schema.gql'),
        sortSchema: true,
        // The schema is documentation for this workshop, so keep it explorable.
        introspection: true,
        playground: false,
        plugins: [ApolloServerPluginLandingPageLocalDefault({ embed: true })],
        context: ({ req }: GraphqlContext): GraphqlContext => ({ req }),
        formatError: formatGraphqlError,
      }),
    }),

    UsersModule,
    AuthModule,
    ProjectsModule,
    TasksModule,
    CommentsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
