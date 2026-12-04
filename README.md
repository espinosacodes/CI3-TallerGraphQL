# CI3 Taller GraphQL

GraphQL API built with **NestJS 12**, **Apollo Server 5**, **TypeORM** and **PostgreSQL**. It is the GraphQL translation of the REST API we built in Computación en Internet 3 (users with JWT and roles), extended with a main module (**projects**), a second module linked to it (**tasks**), and **comments** with **reactions**.

Everything goes through a single endpoint, `POST /graphql`. The only other route is `GET /health`, which the cloud provider uses for health checks.

| | |
|---|---|
| GraphQL endpoint (local) | http://localhost:3000/graphql (opening it in a browser shows Apollo Sandbox) |
| GraphQL endpoint (cloud) | https://ci3-taller-graphql.santiagoespinosagiraldo1.workers.dev/graphql (Apollo Sandbox in a browser; health at `/health`) |
| Schema (SDL) | [`schema.gql`](schema.gql) |
| Every operation, with fragments | [`docs/operations.graphql`](docs/operations.graphql) |
| Postman collection (40 requests with assertions) | [`docs/postman_collection.json`](docs/postman_collection.json) |
| Postman environment for the cloud API | [`docs/cloud.postman_environment.json`](docs/cloud.postman_environment.json) |

## Contents

1. [Features](#features)
2. [Run it](#run-it)
3. [Environment variables](#environment-variables)
4. [Data model](#data-model)
5. [Roles and permissions](#roles-and-permissions)
6. [Operations and input types](#operations-and-input-types)
7. [Fragments](#fragments)
8. [Error handling](#error-handling)
9. [Validations](#validations)
10. [Reviewing the functionality](#reviewing-the-functionality)
11. [From REST to GraphQL](#from-rest-to-graphql)
12. [Project structure](#project-structure)
13. [Deployment](#deployment)
14. [Not implemented and difficulties](#not-implemented-and-difficulties)

## Features

- **Authentication with JWT**: `signup` and `login` mutations return a signed token. Every other operation requires `Authorization: Bearer <token>`. The user is reloaded from the database on every request, so a deactivated or deleted user loses access immediately.
- **Roles**: `superadmin` and `user`. A superadmin is created automatically on startup from environment variables.
- **User management**: every authenticated user can list and read users; only a superadmin can create, update (including role and active flag) or delete them.
- **Projects (module 1)**: full CRUD. Users manage only their own projects; a superadmin manages anyone's and can create projects on behalf of another user.
- **Tasks (module 2)**: belong to a project and can be assigned to a user. The project owner manages them; the assignee can see the task and change its status.
- **Comments and reactions**: anyone who can see a task can comment on it and react to comments (`LIKE`, `LOVE`, `LAUGH`, `WOW`, `SAD`).
- **Nested queries**: a single request can fetch a project with its owner, tasks, assignees, comments and reaction counts.
- **Filtering and pagination** on every list (`limit`, `offset`, `status`, `priority`, `search`, `ownerId`).
- **Uniform error format** with stable codes (`UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `BAD_USER_INPUT`...).
- **Input validation** with class-validator on every input type.

## Run it

Requirements: Node.js 20+ (tested with 22) and Docker (or any PostgreSQL 14+).

### Option A: local Node + Postgres in Docker (recommended for development)

```bash
cp .env.example .env
docker compose up -d db        # PostgreSQL on localhost:5433
npm install
npm run start:dev              # http://localhost:3000/graphql
```

On the first start the tables are created (`synchronize: true`) and the superadmin from `.env` is inserted:

```
email:    admin@taller.com
password: Admin1234
```

### Option B: everything in Docker

```bash
docker compose --profile full up -d --build
```

### Useful scripts

| Script | What it does |
|---|---|
| `npm run start:dev` | Development server with reload |
| `npm run build` / `npm start` | Compile to `dist/` and run the compiled build |
| `npm run typecheck` | TypeScript checks without emitting |
| `npm run test:e2e` | End-to-end suite (30 checks) against a running API. `API_URL=<url>` targets another host |
| `npm run test:postman` | Runs the Postman collection with newman |
| `npm run docs` | Regenerates `docs/operations.graphql` and the Postman collection |

## Environment variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `NODE_ENV` | `development` | In `production` the schema is generated in memory instead of written to `schema.gql` |
| `DATABASE_URL` | | Full Postgres URL. If set, the `DB_*` values are ignored (handy on cloud providers) |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD` | `localhost`, `5432` | Individual connection values |
| `DB_SSL` | `false` | `true` for providers that require TLS (Neon, Render, Supabase) |
| `JWT_SECRET` | | **Required.** Secret used to sign tokens |
| `JWT_EXPIRES_IN` | `2h` | Token lifetime |
| `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`, `SUPERADMIN_FULL_NAME` | | Superadmin created on startup if missing |

## Data model

```
User 1───* Project 1───* Task 1───* Comment 1───* Reaction
  │                        │           │              │
  └──────────(assignee)────┘           └──(author)    └──(user)
```

| Entity | Fields |
|---|---|
| `User` | `id`, `email` (unique), `fullName`, `role` (`superadmin` or `user`), `isActive`, `createdAt`, `updatedAt`, `projects` |
| `Project` | `id`, `name`, `description`, `status` (`PLANNED`, `IN_PROGRESS`, `COMPLETED`, `ARCHIVED`), `startDate`, `endDate`, `owner`, `tasks`, `taskCount(status)` |
| `Task` | `id`, `title`, `description`, `status` (`TODO`, `IN_PROGRESS`, `DONE`), `priority` (`LOW`, `MEDIUM`, `HIGH`), `dueDate`, `project`, `assignee`, `comments` |
| `Comment` | `id`, `content`, `author`, `task`, `reactions`, `reactionSummary`, `createdAt`, `updatedAt` |
| `Reaction` | `id`, `type`, `user`, `createdAt` (unique per comment + user + type) |

Deletes cascade: removing a user removes their projects; removing a project removes its tasks, comments and reactions. If an assignee is deleted, the task stays unassigned.

## Roles and permissions

| Operation | Anonymous | `user` | `superadmin` |
|---|---|---|---|
| `signup`, `login` | yes | yes | yes |
| `me`, `revalidateToken`, `users`, `user` | no | yes | yes |
| `createUser`, `updateUser`, `removeUser` | no | no | yes |
| `projects` | no | own projects | all, filter by `ownerId` |
| `project`, `updateProject`, `removeProject` | no | own projects | any project |
| `createProject` | no | for themselves | for anyone (`ownerId`) |
| `tasks(projectId)`, `createTask`, `removeTask` | no | projects they own | any project |
| `task`, `myTasks` | no | owner or assignee | any task |
| `updateTask` | no | owner: every field; assignee: only `status` | any task |
| `comments`, `comment`, `createComment`, `toggleReaction` | no | tasks they can see | any task |
| `updateComment` | no | own comments | own comments |
| `removeComment` | no | own comments | any comment |

Extra safety rules: a superadmin cannot delete or deactivate their own account or change their own role, so the system can never be left without an admin by accident. `User.projects` returns an empty list unless you are that user or a superadmin, and an assignee reaching a project through `myTasks { project { tasks } }` only sees the tasks assigned to them.

How it is enforced:

- `@Auth()` (in [`src/auth/decorators/auth.decorator.ts`](src/auth/decorators/auth.decorator.ts)) combines `GqlAuthGuard` (passport JWT adapted to the GraphQL context) and `RolesGuard`. `@Auth(ValidRoles.superadmin)` restricts to superadmins.
- Ownership checks live in the services (`ProjectsService.assertCanManage`, `TasksService.canView`...), because they depend on data that is only known after loading the record.

## Operations and input types

Full SDL with descriptions: [`schema.gql`](schema.gql). Apollo Sandbox at `/graphql` also shows the docs and autocompletes.

### Queries

| Query | Arguments | Returns |
|---|---|---|
| `me` | | `User!` |
| `revalidateToken` | | `AuthResponse!` |
| `users` | `limit`, `offset` | `[User!]!` |
| `user` | `id: ID!` | `User!` |
| `projects` | `status`, `search`, `ownerId`, `limit`, `offset` | `[Project!]!` |
| `project` | `id: ID!` | `Project!` |
| `tasks` | `projectId: ID!`, `status`, `priority`, `limit`, `offset` | `[Task!]!` |
| `myTasks` | `status`, `priority`, `limit`, `offset` | `[Task!]!` |
| `task` | `id: ID!` | `Task!` |
| `comments` | `taskId: ID!`, `limit`, `offset` | `[Comment!]!` |
| `comment` | `id: ID!` | `Comment!` |

### Mutations

| Mutation | Arguments | Returns |
|---|---|---|
| `signup` | `input: SignupInput!` | `AuthResponse!` |
| `login` | `input: LoginInput!` | `AuthResponse!` |
| `createUser` | `input: CreateUserInput!` | `User!` |
| `updateUser` | `id: ID!`, `input: UpdateUserInput!` | `User!` |
| `removeUser` | `id: ID!` | `DeleteResult!` |
| `createProject` | `input: CreateProjectInput!`, `ownerId: ID` | `Project!` |
| `updateProject` | `id: ID!`, `input: UpdateProjectInput!` | `Project!` |
| `removeProject` | `id: ID!` | `DeleteResult!` |
| `createTask` | `input: CreateTaskInput!` | `Task!` |
| `updateTask` | `id: ID!`, `input: UpdateTaskInput!` | `Task!` |
| `removeTask` | `id: ID!` | `DeleteResult!` |
| `createComment` | `input: CreateCommentInput!` | `Comment!` |
| `updateComment` | `id: ID!`, `input: UpdateCommentInput!` | `Comment!` |
| `removeComment` | `id: ID!` | `DeleteResult!` |
| `toggleReaction` | `input: ToggleReactionInput!` | `Comment!` |

### Input types

| Input | Fields (`!` = required) |
|---|---|
| `SignupInput` | `email!`, `password!`, `fullName!` |
| `LoginInput` | `email!`, `password!` |
| `CreateUserInput` | `email!`, `password!`, `fullName!`, `role` (default `user`) |
| `UpdateUserInput` | `email`, `password`, `fullName`, `role`, `isActive` |
| `CreateProjectInput` | `name!`, `description`, `status`, `startDate`, `endDate` |
| `UpdateProjectInput` | same fields, all optional |
| `CreateTaskInput` | `projectId!`, `title!`, `description`, `status`, `priority`, `dueDate`, `assigneeId` |
| `UpdateTaskInput` | `title`, `description`, `status`, `priority`, `dueDate`, `assigneeId` (`null` unassigns) |
| `CreateCommentInput` | `taskId!`, `content!` |
| `UpdateCommentInput` | `content!` |
| `ToggleReactionInput` | `commentId!`, `type!` |

### Example

```graphql
mutation {
  login(input: { email: "admin@taller.com", password: "Admin1234" }) {
    token
  }
}
```

Then, with the header `Authorization: Bearer <token>`:

```graphql
query ProjectDetail($id: ID!) {
  project(id: $id) {
    name
    status
    owner { fullName }
    taskCount
    doneCount: taskCount(status: DONE)
    tasks(status: IN_PROGRESS) {
      title
      assignee { fullName }
      comments {
        content
        author { fullName }
        reactionSummary { type count reactedByMe }
      }
    }
  }
}
```

## Fragments

The client side documents ([`test/graphql/fragments.ts`](test/graphql/fragments.ts)) define one fragment per type and every operation is built from them, so each field list is written once:

```graphql
fragment UserFields on User { id email fullName role isActive createdAt }

fragment ProjectFields on Project {
  id name description status startDate endDate createdAt updatedAt
  owner { ...UserFields }
}

fragment TaskFields on Task {
  id title description status priority dueDate
  assignee { ...UserFields }
}

fragment CommentFields on Comment {
  id content createdAt updatedAt
  author { ...UserFields }
  reactionSummary { ...ReactionSummaryFields }
}

query ProjectDetail($id: ID!) {
  project(id: $id) {
    ...ProjectFields
    tasks {
      ...TaskFields
      comments { ...CommentFields }
    }
  }
}
```

`UserFields` is reused inside four other fragments, and `AuthFields`, `DeleteFields` and `ReactionSummaryFields` are shared by several mutations. The same documents feed three things, so they never drift apart: the e2e suite, [`docs/operations.graphql`](docs/operations.graphql) and the Postman collection (both generated by `npm run docs`).

## Error handling

Every error, whatever its origin, leaves the API with the same shape (see [`src/common/errors/format-graphql-error.ts`](src/common/errors/format-graphql-error.ts)):

```json
{
  "errors": [
    {
      "message": "You can only manage your own projects",
      "path": ["project"],
      "extensions": { "code": "FORBIDDEN", "statusCode": 403 }
    }
  ],
  "data": null
}
```

| `extensions.code` | When |
|---|---|
| `UNAUTHENTICATED` | Missing, invalid or expired token; wrong credentials; inactive user |
| `FORBIDDEN` | Authenticated but not allowed (wrong role or not the owner) |
| `NOT_FOUND` | The id does not exist |
| `CONFLICT` | Unique constraint violated (for example a repeated email) |
| `BAD_USER_INPUT` | Validation failed. With several problems the message is `Input validation failed` and every message is listed in `extensions.details` |
| `GRAPHQL_VALIDATION_FAILED` | The query does not match the schema (unknown field, wrong type) |
| `INTERNAL_SERVER_ERROR` | Anything unexpected. The real error is logged on the server and never sent to the client, so SQL or stack traces do not leak |

Validation error example:

```json
{
  "message": "Input validation failed",
  "extensions": {
    "code": "BAD_USER_INPUT",
    "statusCode": 400,
    "details": [
      "email must be a valid email",
      "password must be 8 to 32 characters and contain an uppercase letter, a lowercase letter and a number",
      "fullName must be longer than or equal to 2 characters"
    ]
  }
}
```

The services throw regular Nest exceptions (`NotFoundException`, `ForbiddenException`...), and Postgres errors are translated by [`handleDatabaseError`](src/common/errors/database-error.handler.ts) (unique violation becomes `CONFLICT`).

## Validations

| Field | Rule |
|---|---|
| `email` | Valid email, at most 120 characters, stored lowercase and trimmed, unique |
| `password` | 8 to 32 characters with an uppercase letter, a lowercase letter and a number; stored as a bcrypt hash, never exposed in the schema |
| `fullName` | 2 to 80 characters |
| `role`, `status`, `priority`, `type` | Must be one of the enum values (enforced by the schema and by class-validator) |
| `Project.name` | 3 to 100 characters; `description` up to 1000 |
| `startDate`, `endDate`, `dueDate` | Strict ISO date (`YYYY-MM-DD`); `endDate` cannot be before `startDate` (also checked on update against stored values) |
| `Task.title` | 3 to 150 characters; `description` up to 2000 |
| `Comment.content` | Not empty, up to 1000 characters, trimmed |
| Every `id` | Must be a UUID |
| `limit` / `offset` | `limit` 1 to 100, `offset` 0 or more |
| Unknown fields | Rejected (`forbidNonWhitelisted`) |

## Reviewing the functionality

Three ways, from quickest to most visual:

1. **Postman** (the requested review file): import [`docs/postman_collection.json`](docs/postman_collection.json) and run the whole collection with the Collection Runner. The 40 requests are ordered and grouped (Auth, Users, Projects, Tasks, Comments, Cleanup); each one stores tokens and ids for the next and asserts either success or the expected error code. To target the cloud deployment, also import [`docs/cloud.postman_environment.json`](docs/cloud.postman_environment.json) and select it. From the terminal: `npm run test:postman`.
2. **e2e suite**: `npm run test:e2e` runs 30 checks covering every rule in this README. It talks HTTP to a running server, so `API_URL=https://<host>/graphql npm run test:e2e` verifies the deployment too.
3. **Apollo Sandbox**: open http://localhost:3000/graphql, paste [`docs/operations.graphql`](docs/operations.graphql) and set the `Authorization` header.

## From REST to GraphQL

| REST (class project) | GraphQL |
|---|---|
| `POST /api/user/signup` | `mutation signup(input)` |
| `POST /api/user/auth` | `mutation login(input)` |
| `GET /api/users`, `GET /api/users/:id` | `query users`, `query user(id)` |
| `POST`, `PATCH`, `DELETE /api/users/:id` | `createUser`, `updateUser`, `removeUser` |
| `GET /api/projects/:id` + `GET /api/projects/:id/tasks` + `GET /api/tasks/:id/comments` | one `query project(id) { tasks { comments } }` |
| DTO classes + `ValidationPipe` | `@InputType` / `@ArgsType` classes + the same `ValidationPipe` |
| `@Auth()` decorator with `AuthGuard` + `UserRoleGuard` | Same `@Auth()` API with `GqlAuthGuard` + `RolesGuard` reading the GraphQL context |
| `@GetUser()` | `@CurrentUser()` |
| HTTP status codes | `extensions.code` + `extensions.statusCode` |
| Swagger | Typed schema with descriptions, introspection and Apollo Sandbox |

What GraphQL improves here: the client picks exactly the fields it needs (no over-fetching), related data comes in one request instead of several (no under-fetching), and the schema is the documentation and the contract at the same time. Field resolvers such as `Project.tasks`, `Project.taskCount` or `Comment.reactionSummary` only hit the database when the client asks for those fields.

## Project structure

```
src/
  main.ts                        bootstrap, global ValidationPipe, CORS
  app.module.ts                  TypeORM, Apollo (GraphQL) and module wiring
  health.controller.ts           GET /health
  common/
    dto/                         PaginationArgs, DeleteResult
    errors/                      error codes, GraphQL error formatter, DB error mapper
  auth/
    auth.resolver.ts             signup, login, me, revalidateToken
    decorators/                  @Auth(), @CurrentUser(), @RoleProtected()
    guards/                      GqlAuthGuard (JWT), RolesGuard
    strategies/jwt.strategy.ts
  users/                         User entity, roles enum, CRUD (superadmin)
  projects/                      module 1: Project entity and CRUD, User.projects field
  tasks/                         module 2: Task entity and CRUD, Project.tasks / taskCount fields
  comments/                      Comment and Reaction entities, Task.comments field
test/
  graphql/fragments.ts           reusable fragments
  graphql/operations.ts          every operation, built from the fragments
  app.e2e-spec.ts                end-to-end suite (node:test)
scripts/generate-docs.ts         builds docs/operations.graphql and the Postman collection
docs/                            operations.graphql, postman_collection.json
deploy/cloudflare/               Worker + Durable Object that runs the Docker image on Cloudflare
schema.gql                       generated SDL
```

Field resolvers that cross modules live in the dependent module (`Project.tasks` in `tasks/`, `Task.comments` in `comments/`, `User.projects` in `projects/`), so the module graph has no circular imports.

## Deployment

Live at **https://ci3-taller-graphql.santiagoespinosagiraldo1.workers.dev/graphql** on Cloudflare Containers, with PostgreSQL on Neon.

The same [`Dockerfile`](Dockerfile) used locally runs as a Cloudflare Container behind a small Worker ([`deploy/cloudflare`](deploy/cloudflare)). The Worker forwards every request to a single named Durable Object, which starts the container, waits for `/health`, and proxies the request. Postgres lives on Neon because containers have no persistent disk. The container sleeps after 15 minutes without traffic, so the first request after that takes a few seconds (the Worker answers `SERVICE_UNAVAILABLE` if it is still booting).

The cloud superadmin is `admin@taller.com` / `GqAR0XdRY5LK5Bz17a`. It is published here on purpose so the workshop can be reviewed; it would be a deploy secret only in a real system. The same values are in [`docs/cloud.postman_environment.json`](docs/cloud.postman_environment.json).

Check the deployment with the same tools used locally:

```bash
API_URL=https://ci3-taller-graphql.santiagoespinosagiraldo1.workers.dev/graphql SUPERADMIN_PASSWORD=GqAR0XdRY5LK5Bz17a npm run test:e2e
npx -y newman@6 run docs/postman_collection.json -e docs/cloud.postman_environment.json
```

In the Postman app, import both files and select the "CI3 Taller GraphQL (cloud)" environment before running the collection.

Deploy (needs Docker running and `wrangler login` on the account in `deploy/cloudflare/wrangler.jsonc`):

```bash
cd deploy/cloudflare
npm install
npm run deploy
npx wrangler secret put DATABASE_URL          # Neon connection string
npx wrangler secret put JWT_SECRET
npx wrangler secret put SUPERADMIN_PASSWORD
```

Non-secret settings (`NODE_ENV=production`, `DB_SSL=true`, `JWT_EXPIRES_IN`, `SUPERADMIN_EMAIL`) live in `vars` in `wrangler.jsonc`. The tables and the superadmin are created on the first start.

## Not implemented and difficulties

Not implemented:

- **DataLoader / batching**: nested field resolvers run one query per parent (`Project.tasks` for each project, for instance). It is fine at this size, but a list of many projects asking for tasks would cause N+1 queries.
- **Migrations**: the schema is created with TypeORM `synchronize: true`, acceptable for a workshop but not for a real production database.
- **Refresh tokens and token revocation**: there is only an access token (`revalidateToken` issues a new one). Logging out is done client side by discarding the token.
- **Subscriptions** (real-time notifications for new comments) and **query depth or complexity limits**.
- **Project members**: a project relates to users through its owner and its task assignees, not through a separate member list.

Difficulties:

- **Nest 12 is published as ESM**, and Jest could not load it without extra transforms. Instead of fighting the toolchain, the e2e suite became a black-box HTTP client on Node's built-in test runner, which has the bonus of working against the deployed API too.
- **Several `@Args()` on one resolver**: combining an `@ArgsType()` class with a separate named `@Args('projectId')` makes the global `ValidationPipe` (with `forbidNonWhitelisted`) reject `projectId` as an unknown property. The fix was to put the id into the same ArgsType (`ProjectTasksArgs`, `TaskCommentsArgs`).
- **Guards in GraphQL**: passport and the role guard expect an HTTP request, so they had to read it from `GqlExecutionContext` instead of `context.switchToHttp()`.
- **Authorization through nested fields**: a top level check is not enough when the graph lets you walk from a task you can see to its project and from there to every other task. The `Project.tasks` and `User.projects` field resolvers apply their own visibility rules for that reason.
- **Error consistency**: Nest exceptions, class-validator arrays, Apollo validation errors and Postgres errors all have different shapes, so a single `formatError` normalizes them into one format with stable codes and hides internal errors.
