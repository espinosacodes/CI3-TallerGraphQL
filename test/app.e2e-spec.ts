import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import * as ops from './graphql/operations';

/**
 * End-to-end walkthrough of every requirement. It is a black-box client:
 * it talks HTTP to a running API, so it works locally and against the cloud
 * deployment alike:
 *
 *   npm run test:e2e                                  # http://localhost:3000/graphql
 *   API_URL=https://<host>/graphql npm run test:e2e   # deployed API
 *
 * It uses the same fragment-based documents shipped in docs/ and in the
 * Postman collection.
 */

interface GqlError {
  message: string;
  extensions: { code: string; statusCode: number; details?: string[] };
}
interface GqlResponse<T = any> {
  data?: T;
  errors?: GqlError[];
}

const API_URL = process.env.API_URL ?? 'http://localhost:3000/graphql';
const ADMIN_EMAIL = process.env.SUPERADMIN_EMAIL ?? 'admin@taller.com';
const ADMIN_PASSWORD = process.env.SUPERADMIN_PASSWORD ?? 'Admin1234';
const PASSWORD = 'Secret123';
const runId = Date.now();
const email = (name: string) => `${name}.${runId}@e2e.test`;

async function gql<T = any>(
  query: string,
  variables: Record<string, unknown> = {},
  token?: string,
): Promise<GqlResponse<T>> {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ query, variables }),
  });
  return (await res.json()) as GqlResponse<T>;
}

const errorCode = (res: GqlResponse) => res.errors?.[0]?.extensions.code;
const ids = (items: { id: string }[]) => items.map((item) => item.id);

describe(`GraphQL API e2e (${API_URL})`, () => {
  let adminToken: string;
  let aliceToken: string;
  let aliceId: string;
  let bobToken: string;
  let bobId: string;
  let projectId: string;
  let taskId: string;
  let commentId: string;

  before(async () => {
    const admin = await gql(ops.LOGIN, {
      input: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    assert.equal(
      admin.errors,
      undefined,
      'superadmin login failed, check SUPERADMIN_* env vars',
    );
    adminToken = admin.data.login.token;
  });

  after(async () => {
    // Clean up the users created by this run (their data cascades).
    for (const id of [aliceId, bobId].filter(Boolean)) {
      await gql(ops.REMOVE_USER, { id }, adminToken);
    }
  });

  describe('Authentication', () => {
    it('signs up regular users and returns a JWT', async () => {
      const alice = await gql(ops.SIGNUP, {
        input: {
          email: email('alice'),
          password: PASSWORD,
          fullName: 'Alice Doe',
        },
      });
      assert.equal(alice.errors, undefined);
      assert.equal(typeof alice.data.signup.token, 'string');
      assert.equal(alice.data.signup.user.role, 'user');
      aliceToken = alice.data.signup.token;
      aliceId = alice.data.signup.user.id;

      const bob = await gql(ops.SIGNUP, {
        input: { email: email('bob'), password: PASSWORD, fullName: 'Bob Roe' },
      });
      bobToken = bob.data.signup.token;
      bobId = bob.data.signup.user.id;
    });

    it('rejects a duplicated email with CONFLICT', async () => {
      const res = await gql(ops.SIGNUP, {
        input: {
          email: email('alice'),
          password: PASSWORD,
          fullName: 'Alice Again',
        },
      });
      assert.equal(errorCode(res), 'CONFLICT');
    });

    it('validates input and lists every problem in details', async () => {
      const res = await gql(ops.SIGNUP, {
        input: { email: 'not-an-email', password: 'short', fullName: 'A' },
      });
      assert.equal(errorCode(res), 'BAD_USER_INPUT');
      assert.ok(res.errors![0].extensions.details!.length >= 3);
    });

    it('rejects wrong credentials with UNAUTHENTICATED', async () => {
      const res = await gql(ops.LOGIN, {
        input: { email: email('alice'), password: 'Wrong1234' },
      });
      assert.equal(errorCode(res), 'UNAUTHENTICATED');
    });

    it('logs in and resolves me', async () => {
      const login = await gql(ops.LOGIN, {
        input: { email: email('alice'), password: PASSWORD },
      });
      assert.equal(login.data.login.user.id, aliceId);
      const me = await gql(ops.ME, {}, login.data.login.token);
      assert.equal(me.data.me.email, email('alice'));
    });

    it('requires a token for protected operations', async () => {
      assert.equal(errorCode(await gql(ops.USERS)), 'UNAUTHENTICATED');
      assert.equal(
        errorCode(await gql(ops.USERS, {}, 'garbage.token.value')),
        'UNAUTHENTICATED',
      );
    });

    it('reports schema errors as GRAPHQL_VALIDATION_FAILED', async () => {
      const res = await gql('query { me { doesNotExist } }', {}, aliceToken);
      assert.equal(errorCode(res), 'GRAPHQL_VALIDATION_FAILED');
    });
  });

  describe('User management', () => {
    let tempUserId: string;

    it('lets any authenticated user list users', async () => {
      const res = await gql(ops.USERS, { limit: 100 }, aliceToken);
      const userIds = ids(res.data.users);
      assert.ok(userIds.includes(aliceId) && userIds.includes(bobId));
    });

    it('forbids regular users from creating, updating or deleting users', async () => {
      const create = await gql(
        ops.CREATE_USER,
        {
          input: { email: email('nope'), password: PASSWORD, fullName: 'Nope' },
        },
        aliceToken,
      );
      assert.equal(errorCode(create), 'FORBIDDEN');
      assert.equal(
        errorCode(
          await gql(
            ops.UPDATE_USER,
            { id: bobId, input: { fullName: 'Hacked' } },
            aliceToken,
          ),
        ),
        'FORBIDDEN',
      );
      assert.equal(
        errorCode(await gql(ops.REMOVE_USER, { id: bobId }, aliceToken)),
        'FORBIDDEN',
      );
    });

    it('lets the superadmin create, update and delete users', async () => {
      const created = await gql(
        ops.CREATE_USER,
        {
          input: {
            email: email('temp'),
            password: PASSWORD,
            fullName: 'Temp User',
            role: 'superadmin',
          },
        },
        adminToken,
      );
      assert.equal(created.data.createUser.role, 'superadmin');
      tempUserId = created.data.createUser.id;

      const updated = await gql(
        ops.UPDATE_USER,
        {
          id: tempUserId,
          input: { fullName: 'Temp Renamed', role: 'user', isActive: false },
        },
        adminToken,
      );
      const { fullName, role, isActive } = updated.data.updateUser;
      assert.deepEqual(
        { fullName, role, isActive },
        { fullName: 'Temp Renamed', role: 'user', isActive: false },
      );

      const login = await gql(ops.LOGIN, {
        input: { email: email('temp'), password: PASSWORD },
      });
      assert.equal(login.errors![0].message, 'User is inactive');

      const removed = await gql(
        ops.REMOVE_USER,
        { id: tempUserId },
        adminToken,
      );
      assert.deepEqual(removed.data.removeUser, {
        id: tempUserId,
        deleted: true,
      });
    });

    it('returns NOT_FOUND for unknown ids and BAD_USER_INPUT for malformed ones', async () => {
      const missing = await gql(
        ops.USER,
        { id: '00000000-0000-4000-8000-000000000000' },
        adminToken,
      );
      assert.equal(errorCode(missing), 'NOT_FOUND');
      assert.equal(
        errorCode(await gql(ops.USER, { id: 'abc' }, adminToken)),
        'BAD_USER_INPUT',
      );
    });
  });

  describe('Projects (module 1)', () => {
    it('creates a project owned by the caller', async () => {
      const res = await gql(
        ops.CREATE_PROJECT,
        {
          input: {
            name: 'Thesis',
            description: 'Final project',
            startDate: '2026-08-01',
            endDate: '2026-12-01',
          },
        },
        aliceToken,
      );
      assert.equal(res.errors, undefined);
      assert.equal(res.data.createProject.owner.id, aliceId);
      assert.equal(res.data.createProject.status, 'PLANNED');
      projectId = res.data.createProject.id;
    });

    it('validates the date range', async () => {
      const res = await gql(
        ops.CREATE_PROJECT,
        {
          input: {
            name: 'Bad dates',
            startDate: '2026-12-01',
            endDate: '2026-01-01',
          },
        },
        aliceToken,
      );
      assert.equal(errorCode(res), 'BAD_USER_INPUT');
    });

    it('lists only the caller projects for regular users', async () => {
      const bobProjects = await gql(ops.PROJECTS, {}, bobToken);
      assert.deepEqual(bobProjects.data.projects, []);
      const aliceProjects = await gql(
        ops.PROJECTS,
        { search: 'thes' },
        aliceToken,
      );
      assert.equal(aliceProjects.data.projects.length, 1);
    });

    it('forbids other users from reading, updating or deleting it', async () => {
      assert.equal(
        errorCode(await gql(ops.PROJECT_DETAIL, { id: projectId }, bobToken)),
        'FORBIDDEN',
      );
      assert.equal(
        errorCode(
          await gql(
            ops.UPDATE_PROJECT,
            { id: projectId, input: { name: 'Mine now' } },
            bobToken,
          ),
        ),
        'FORBIDDEN',
      );
      assert.equal(
        errorCode(await gql(ops.REMOVE_PROJECT, { id: projectId }, bobToken)),
        'FORBIDDEN',
      );
    });

    it('lets the owner update it', async () => {
      const res = await gql(
        ops.UPDATE_PROJECT,
        { id: projectId, input: { status: 'IN_PROGRESS' } },
        aliceToken,
      );
      assert.equal(res.data.updateProject.status, 'IN_PROGRESS');
    });

    it('lets the superadmin see and manage any project', async () => {
      const list = await gql(ops.PROJECTS, { ownerId: aliceId }, adminToken);
      assert.ok(ids(list.data.projects).includes(projectId));

      const created = await gql(
        ops.CREATE_PROJECT,
        { input: { name: 'Assigned by admin' }, ownerId: bobId },
        adminToken,
      );
      assert.equal(created.data.createProject.owner.id, bobId);
      const removed = await gql(
        ops.REMOVE_PROJECT,
        { id: created.data.createProject.id },
        adminToken,
      );
      assert.equal(removed.data.removeProject.deleted, true);
    });

    it('does not let regular users create projects for someone else', async () => {
      const res = await gql(
        ops.CREATE_PROJECT,
        { input: { name: 'For Bob' }, ownerId: bobId },
        aliceToken,
      );
      assert.equal(errorCode(res), 'FORBIDDEN');
    });
  });

  describe('Tasks (module 2, linked to projects and users)', () => {
    it('lets the project owner create a task assigned to another user', async () => {
      const res = await gql(
        ops.CREATE_TASK,
        {
          input: {
            projectId,
            title: 'Write chapter 1',
            priority: 'HIGH',
            dueDate: '2026-09-15',
            assigneeId: bobId,
          },
        },
        aliceToken,
      );
      assert.equal(res.errors, undefined);
      assert.equal(res.data.createTask.assignee.id, bobId);
      taskId = res.data.createTask.id;

      await gql(
        ops.CREATE_TASK,
        { input: { projectId, title: 'Private task' } },
        aliceToken,
      );
    });

    it('does not let a non owner add tasks to the project', async () => {
      const res = await gql(
        ops.CREATE_TASK,
        { input: { projectId, title: 'Sneaky' } },
        bobToken,
      );
      assert.equal(errorCode(res), 'FORBIDDEN');
    });

    it('shows the assignee only their tasks, even through the project', async () => {
      const mine = await gql(ops.MY_TASKS, {}, bobToken);
      assert.deepEqual(ids(mine.data.myTasks), [taskId]);

      const nested = await gql(
        `query { myTasks { project { id taskCount tasks { id } } } }`,
        {},
        bobToken,
      );
      assert.equal(nested.data.myTasks[0].project.taskCount, 1);
      assert.deepEqual(nested.data.myTasks[0].project.tasks, [{ id: taskId }]);
    });

    it('lets the assignee change only the status', async () => {
      const ok = await gql(
        ops.UPDATE_TASK,
        { id: taskId, input: { status: 'IN_PROGRESS' } },
        bobToken,
      );
      assert.equal(ok.data.updateTask.status, 'IN_PROGRESS');
      const denied = await gql(
        ops.UPDATE_TASK,
        { id: taskId, input: { title: 'Renamed' } },
        bobToken,
      );
      assert.equal(errorCode(denied), 'FORBIDDEN');
      assert.equal(
        errorCode(await gql(ops.REMOVE_TASK, { id: taskId }, bobToken)),
        'FORBIDDEN',
      );
    });

    it('filters the tasks of a project', async () => {
      const all = await gql(ops.TASKS, { projectId }, aliceToken);
      assert.equal(all.data.tasks.length, 2);
      const high = await gql(
        ops.TASKS,
        { projectId, priority: 'HIGH' },
        aliceToken,
      );
      assert.equal(high.data.tasks.length, 1);
    });
  });

  describe('Comments and reactions', () => {
    it('lets anyone who sees the task comment on it', async () => {
      const res = await gql(
        ops.CREATE_COMMENT,
        { input: { taskId, content: '  Started the draft  ' } },
        bobToken,
      );
      assert.equal(res.data.createComment.content, 'Started the draft');
      assert.equal(res.data.createComment.author.id, bobId);
      commentId = res.data.createComment.id;
    });

    it('rejects empty comments', async () => {
      const res = await gql(
        ops.CREATE_COMMENT,
        { input: { taskId, content: '' } },
        bobToken,
      );
      assert.equal(errorCode(res), 'BAD_USER_INPUT');
    });

    it('toggles reactions and aggregates them', async () => {
      await gql(
        ops.TOGGLE_REACTION,
        { input: { commentId, type: 'LIKE' } },
        aliceToken,
      );
      const res = await gql(
        ops.TOGGLE_REACTION,
        { input: { commentId, type: 'LIKE' } },
        bobToken,
      );
      assert.deepEqual(res.data.toggleReaction.reactionSummary, [
        { type: 'LIKE', count: 2, reactedByMe: true },
      ]);

      const undo = await gql(
        ops.TOGGLE_REACTION,
        { input: { commentId, type: 'LIKE' } },
        bobToken,
      );
      assert.deepEqual(undo.data.toggleReaction.reactionSummary, [
        { type: 'LIKE', count: 1, reactedByMe: false },
      ]);
    });

    it('only lets the author edit a comment', async () => {
      assert.equal(
        errorCode(
          await gql(
            ops.UPDATE_COMMENT,
            { id: commentId, input: { content: 'x' } },
            aliceToken,
          ),
        ),
        'FORBIDDEN',
      );
      const ok = await gql(
        ops.UPDATE_COMMENT,
        { id: commentId, input: { content: 'Draft done' } },
        bobToken,
      );
      assert.equal(ok.data.updateComment.content, 'Draft done');
    });

    it('returns the whole tree in a single request', async () => {
      const res = await gql(ops.PROJECT_DETAIL, { id: projectId }, aliceToken);
      assert.equal(res.errors, undefined);
      const project = res.data.project;
      assert.equal(project.taskCount, 2);
      const task = project.tasks.find((t: { id: string }) => t.id === taskId);
      assert.equal(task.comments[0].content, 'Draft done');
      assert.deepEqual(task.comments[0].reactionSummary, [
        { type: 'LIKE', count: 1, reactedByMe: true },
      ]);
    });

    it('lets the superadmin delete any comment', async () => {
      const res = await gql(ops.REMOVE_COMMENT, { id: commentId }, adminToken);
      assert.deepEqual(res.data.removeComment, {
        id: commentId,
        deleted: true,
      });
      const comments = await gql(ops.COMMENTS, { taskId }, aliceToken);
      assert.deepEqual(comments.data.comments, []);
    });
  });

  describe('Cascading deletes', () => {
    it('removes tasks with their project', async () => {
      await gql(ops.REMOVE_PROJECT, { id: projectId }, aliceToken);
      assert.equal(
        errorCode(await gql(ops.TASK, { id: taskId }, aliceToken)),
        'NOT_FOUND',
      );
    });
  });
});
