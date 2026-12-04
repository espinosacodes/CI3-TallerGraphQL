import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Kind, parse, print } from 'graphql';
import * as ops from '../test/graphql/operations';

/**
 * Builds docs/operations.graphql and the Postman collection from the same
 * documents the e2e suite runs, so the three never drift apart.
 *
 *   npm run docs
 */

type Auth = 'none' | 'admin' | 'alice' | 'bob';

interface Request {
  folder: string;
  name: string;
  description: string;
  query: string;
  variables: Record<string, unknown>;
  auth: Auth;
  /** Postman test script lines, used to store tokens and ids. */
  capture?: string[];
}

const save = (variable: string, path: string) =>
  `if (json.data) pm.collectionVariables.set('${variable}', json.data.${path});`;

const expectOk = [
  "pm.test('no GraphQL errors', () => pm.expect(json.errors).to.be.undefined);",
];
const expectCode = (code: string) => [
  `pm.test('fails with ${code}', () => pm.expect(json.errors[0].extensions.code).to.eql('${code}'));`,
];

const requests: Request[] = [
  // ---- Auth
  {
    folder: '1. Auth',
    name: 'Login superadmin',
    description: 'Logs in with the superadmin created on startup.',
    query: ops.LOGIN,
    auth: 'none',
    variables: {
      input: { email: '{{adminEmail}}', password: '{{adminPassword}}' },
    },
    capture: [...expectOk, save('adminToken', 'login.token')],
  },
  {
    folder: '1. Auth',
    name: 'Signup Alice',
    description: 'Public registration. New users always get the `user` role.',
    query: ops.SIGNUP,
    auth: 'none',
    variables: {
      input: {
        email: 'alice.{{runId}}@demo.com',
        password: 'Secret123',
        fullName: 'Alice Doe',
      },
    },
    capture: [
      ...expectOk,
      save('aliceToken', 'signup.token'),
      save('aliceId', 'signup.user.id'),
    ],
  },
  {
    folder: '1. Auth',
    name: 'Signup Bob',
    description: 'Second regular user, used to show ownership rules.',
    query: ops.SIGNUP,
    auth: 'none',
    variables: {
      input: {
        email: 'bob.{{runId}}@demo.com',
        password: 'Secret123',
        fullName: 'Bob Roe',
      },
    },
    capture: [
      ...expectOk,
      save('bobToken', 'signup.token'),
      save('bobId', 'signup.user.id'),
    ],
  },
  {
    folder: '1. Auth',
    name: 'Signup with invalid input',
    description:
      'Shows validation errors: BAD_USER_INPUT with every message in `extensions.details`.',
    query: ops.SIGNUP,
    auth: 'none',
    variables: {
      input: { email: 'not-an-email', password: 'short', fullName: 'A' },
    },
    capture: expectCode('BAD_USER_INPUT'),
  },
  {
    folder: '1. Auth',
    name: 'Login with wrong password',
    description:
      'UNAUTHENTICATED, same message whether the email exists or not.',
    query: ops.LOGIN,
    auth: 'none',
    variables: {
      input: { email: 'alice.{{runId}}@demo.com', password: 'Wrong1234' },
    },
    capture: expectCode('UNAUTHENTICATED'),
  },
  {
    folder: '1. Auth',
    name: 'Me',
    description: 'Current user and their projects.',
    query: ops.ME,
    auth: 'alice',
    variables: {},
    capture: expectOk,
  },
  {
    folder: '1. Auth',
    name: 'Revalidate token',
    description: 'Returns a fresh JWT.',
    query: ops.REVALIDATE_TOKEN,
    auth: 'alice',
    variables: {},
    capture: expectOk,
  },
  {
    folder: '1. Auth',
    name: 'Users without token',
    description: 'Every operation except signup/login requires a JWT.',
    query: ops.USERS,
    auth: 'none',
    variables: {},
    capture: expectCode('UNAUTHENTICATED'),
  },

  // ---- Users
  {
    folder: '2. Users',
    name: 'List users (regular user)',
    description: 'Any authenticated user can list users.',
    query: ops.USERS,
    auth: 'alice',
    variables: { limit: 20, offset: 0 },
    capture: expectOk,
  },
  {
    folder: '2. Users',
    name: 'Get user',
    description: 'Any authenticated user can read a user.',
    query: ops.USER,
    auth: 'alice',
    variables: { id: '{{bobId}}' },
    capture: expectOk,
  },
  {
    folder: '2. Users',
    name: 'Create user (regular user, forbidden)',
    description: 'Only a superadmin can create users.',
    query: ops.CREATE_USER,
    auth: 'alice',
    variables: {
      input: {
        email: 'temp.{{runId}}@demo.com',
        password: 'Secret123',
        fullName: 'Temp',
      },
    },
    capture: expectCode('FORBIDDEN'),
  },
  {
    folder: '2. Users',
    name: 'Create user (superadmin)',
    description: 'Superadmin can create users with any role.',
    query: ops.CREATE_USER,
    auth: 'admin',
    variables: {
      input: {
        email: 'temp.{{runId}}@demo.com',
        password: 'Secret123',
        fullName: 'Temp User',
        role: 'user',
      },
    },
    capture: [...expectOk, save('tempUserId', 'createUser.id')],
  },
  {
    folder: '2. Users',
    name: 'Update user (superadmin)',
    description: 'Change name, role, password or deactivate.',
    query: ops.UPDATE_USER,
    auth: 'admin',
    variables: {
      id: '{{tempUserId}}',
      input: { fullName: 'Temp Renamed', role: 'superadmin', isActive: false },
    },
    capture: expectOk,
  },
  {
    folder: '2. Users',
    name: 'Delete user (regular user, forbidden)',
    description: 'Only a superadmin can delete users.',
    query: ops.REMOVE_USER,
    auth: 'alice',
    variables: { id: '{{tempUserId}}' },
    capture: expectCode('FORBIDDEN'),
  },
  {
    folder: '2. Users',
    name: 'Delete user (superadmin)',
    description: 'Deletes the user and, by cascade, their projects.',
    query: ops.REMOVE_USER,
    auth: 'admin',
    variables: { id: '{{tempUserId}}' },
    capture: expectOk,
  },

  // ---- Projects
  {
    folder: '3. Projects',
    name: 'Create project',
    description: 'The caller becomes the owner.',
    query: ops.CREATE_PROJECT,
    auth: 'alice',
    variables: {
      input: {
        name: 'Thesis',
        description: 'Final degree project',
        startDate: '2026-08-01',
        endDate: '2026-12-01',
      },
    },
    capture: [...expectOk, save('projectId', 'createProject.id')],
  },
  {
    folder: '3. Projects',
    name: 'Create project with invalid dates',
    description: 'endDate before startDate is rejected.',
    query: ops.CREATE_PROJECT,
    auth: 'alice',
    variables: {
      input: {
        name: 'Bad dates',
        startDate: '2026-12-01',
        endDate: '2026-01-01',
      },
    },
    capture: expectCode('BAD_USER_INPUT'),
  },
  {
    folder: '3. Projects',
    name: 'List my projects',
    description:
      'Regular users only see their own projects. Supports status, search and pagination.',
    query: ops.PROJECTS,
    auth: 'alice',
    variables: { search: 'thes', limit: 10, offset: 0 },
    capture: expectOk,
  },
  {
    folder: '3. Projects',
    name: 'List all projects (superadmin)',
    description: 'Superadmins see every project and may filter by owner.',
    query: ops.PROJECTS,
    auth: 'admin',
    variables: { ownerId: '{{aliceId}}' },
    capture: expectOk,
  },
  {
    folder: '3. Projects',
    name: "Read someone else's project (forbidden)",
    description: "Bob cannot read Alice's project.",
    query: ops.PROJECT_DETAIL,
    auth: 'bob',
    variables: { id: '{{projectId}}' },
    capture: expectCode('FORBIDDEN'),
  },
  {
    folder: '3. Projects',
    name: 'Update project',
    description: 'Owner or superadmin.',
    query: ops.UPDATE_PROJECT,
    auth: 'alice',
    variables: { id: '{{projectId}}', input: { status: 'IN_PROGRESS' } },
    capture: expectOk,
  },
  {
    folder: '3. Projects',
    name: 'Create project for another user (superadmin)',
    description: 'Superadmins manage projects of any user.',
    query: ops.CREATE_PROJECT,
    auth: 'admin',
    variables: { input: { name: 'Assigned by admin' }, ownerId: '{{bobId}}' },
    capture: [...expectOk, save('bobProjectId', 'createProject.id')],
  },

  // ---- Tasks
  {
    folder: '4. Tasks',
    name: 'Create task assigned to Bob',
    description:
      'Project owner creates a task linked to the project and assigned to a user.',
    query: ops.CREATE_TASK,
    auth: 'alice',
    variables: {
      input: {
        projectId: '{{projectId}}',
        title: 'Write chapter 1',
        priority: 'HIGH',
        dueDate: '2026-09-15',
        assigneeId: '{{bobId}}',
      },
    },
    capture: [...expectOk, save('taskId', 'createTask.id')],
  },
  {
    folder: '4. Tasks',
    name: 'Create second task',
    description: 'Not assigned, so Bob will not see it.',
    query: ops.CREATE_TASK,
    auth: 'alice',
    variables: {
      input: { projectId: '{{projectId}}', title: 'Review bibliography' },
    },
    capture: expectOk,
  },
  {
    folder: '4. Tasks',
    name: 'List project tasks',
    description: 'Filter by status and priority.',
    query: ops.TASKS,
    auth: 'alice',
    variables: { projectId: '{{projectId}}', priority: 'HIGH' },
    capture: expectOk,
  },
  {
    folder: '4. Tasks',
    name: 'My tasks (assignee)',
    description: 'Tasks assigned to the caller across every project.',
    query: ops.MY_TASKS,
    auth: 'bob',
    variables: {},
    capture: expectOk,
  },
  {
    folder: '4. Tasks',
    name: 'Update task status (assignee)',
    description: 'The assignee can change only the status.',
    query: ops.UPDATE_TASK,
    auth: 'bob',
    variables: { id: '{{taskId}}', input: { status: 'IN_PROGRESS' } },
    capture: expectOk,
  },
  {
    folder: '4. Tasks',
    name: 'Rename task (assignee, forbidden)',
    description: 'Any other field is reserved to the owner.',
    query: ops.UPDATE_TASK,
    auth: 'bob',
    variables: { id: '{{taskId}}', input: { title: 'Renamed' } },
    capture: expectCode('FORBIDDEN'),
  },

  // ---- Comments
  {
    folder: '5. Comments & reactions',
    name: 'Create comment',
    description: 'Anyone who can see the task can comment.',
    query: ops.CREATE_COMMENT,
    auth: 'bob',
    variables: {
      input: { taskId: '{{taskId}}', content: 'Started the draft' },
    },
    capture: [...expectOk, save('commentId', 'createComment.id')],
  },
  {
    folder: '5. Comments & reactions',
    name: 'React to comment',
    description: 'Toggles a reaction (call again to remove it).',
    query: ops.TOGGLE_REACTION,
    auth: 'alice',
    variables: { input: { commentId: '{{commentId}}', type: 'LIKE' } },
    capture: expectOk,
  },
  {
    folder: '5. Comments & reactions',
    name: 'List comments',
    description: 'Comments with author and reaction summary.',
    query: ops.COMMENTS,
    auth: 'alice',
    variables: { taskId: '{{taskId}}' },
    capture: expectOk,
  },
  {
    folder: '5. Comments & reactions',
    name: "Edit someone else's comment (forbidden)",
    description: 'Only the author edits a comment.',
    query: ops.UPDATE_COMMENT,
    auth: 'alice',
    variables: { id: '{{commentId}}', input: { content: 'Edited' } },
    capture: expectCode('FORBIDDEN'),
  },
  {
    folder: '5. Comments & reactions',
    name: 'Edit own comment',
    description: 'Author edits the comment.',
    query: ops.UPDATE_COMMENT,
    auth: 'bob',
    variables: { id: '{{commentId}}', input: { content: 'Draft finished' } },
    capture: expectOk,
  },
  {
    folder: '5. Comments & reactions',
    name: 'Project tree in one request',
    description:
      'Project, tasks, assignees, comments and reactions in a single round trip.',
    query: ops.PROJECT_DETAIL,
    auth: 'alice',
    variables: { id: '{{projectId}}' },
    capture: expectOk,
  },
  {
    folder: '5. Comments & reactions',
    name: 'Task detail',
    description: 'Task with project and comments.',
    query: ops.TASK,
    auth: 'bob',
    variables: { id: '{{taskId}}' },
    capture: expectOk,
  },

  // ---- Cleanup
  {
    folder: '6. Cleanup',
    name: 'Delete comment (superadmin)',
    description: 'Author or superadmin.',
    query: ops.REMOVE_COMMENT,
    auth: 'admin',
    variables: { id: '{{commentId}}' },
    capture: expectOk,
  },
  {
    folder: '6. Cleanup',
    name: 'Delete task',
    description: 'Owner or superadmin.',
    query: ops.REMOVE_TASK,
    auth: 'alice',
    variables: { id: '{{taskId}}' },
    capture: expectOk,
  },
  {
    folder: '6. Cleanup',
    name: 'Delete project',
    description: 'Removes remaining tasks and comments by cascade.',
    query: ops.REMOVE_PROJECT,
    auth: 'alice',
    variables: { id: '{{projectId}}' },
    capture: expectOk,
  },
  {
    folder: '6. Cleanup',
    name: 'Delete Alice',
    description: 'Superadmin removes the demo users.',
    query: ops.REMOVE_USER,
    auth: 'admin',
    variables: { id: '{{aliceId}}' },
    capture: expectOk,
  },
  {
    folder: '6. Cleanup',
    name: 'Delete Bob',
    description: 'Also deletes the project the admin created for Bob.',
    query: ops.REMOVE_USER,
    auth: 'admin',
    variables: { id: '{{bobId}}' },
    capture: expectOk,
  },
];

const TOKEN_VAR: Record<Exclude<Auth, 'none'>, string> = {
  admin: 'adminToken',
  alice: 'aliceToken',
  bob: 'bobToken',
};

const item = (r: Request) => ({
  name: r.name,
  event: [
    {
      listen: 'test',
      script: {
        type: 'text/javascript',
        exec: ['const json = pm.response.json();', ...(r.capture ?? [])],
      },
    },
  ],
  request: {
    method: 'POST',
    description: r.description,
    header: [
      { key: 'Content-Type', value: 'application/json' },
      ...(r.auth === 'none'
        ? []
        : [{ key: 'Authorization', value: `Bearer {{${TOKEN_VAR[r.auth]}}}` }]),
    ],
    body: {
      mode: 'graphql',
      graphql: {
        query: print(parse(r.query)),
        variables: JSON.stringify(r.variables, null, 2),
      },
    },
    url: { raw: '{{baseUrl}}', host: ['{{baseUrl}}'] },
  },
});

const folders = [...new Set(requests.map((r) => r.folder))];
const collection = {
  info: {
    name: 'CI3 Taller GraphQL',
    description:
      'Walkthrough of every feature. Run the whole collection in order (Collection Runner): it logs in as superadmin, registers two users and exercises users, projects, tasks, comments, reactions, validation and authorization errors, then cleans up. Change `baseUrl` to target the cloud deployment.',
    schema:
      'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  event: [
    {
      listen: 'prerequest',
      script: {
        type: 'text/javascript',
        exec: [
          "if (!pm.collectionVariables.get('runId')) pm.collectionVariables.set('runId', Date.now());",
        ],
      },
    },
  ],
  variable: [
    { key: 'baseUrl', value: 'http://localhost:3000/graphql' },
    { key: 'adminEmail', value: 'admin@taller.com' },
    { key: 'adminPassword', value: 'Admin1234' },
    { key: 'runId', value: '' },
    ...[
      'adminToken',
      'aliceToken',
      'aliceId',
      'bobToken',
      'bobId',
      'tempUserId',
      'projectId',
      'bobProjectId',
      'taskId',
      'commentId',
    ].map((key) => ({ key, value: '' })),
  ],
  item: folders.map((folder) => ({
    name: folder,
    item: requests.filter((r) => r.folder === folder).map(item),
  })),
};

const docsDir = join(__dirname, '..', 'docs');
writeFileSync(
  join(docsDir, 'postman_collection.json'),
  JSON.stringify(collection, null, 2) + '\n',
);

// operations.graphql: every fragment once, then every operation without its inlined fragments.
const fragmentBlocks = new Map<string, string>();
const operationBlocks: string[] = [];
for (const doc of Object.values(ops)) {
  for (const definition of parse(doc).definitions) {
    if (definition.kind === Kind.FRAGMENT_DEFINITION) {
      fragmentBlocks.set(definition.name.value, print(definition));
    } else {
      operationBlocks.push(print(definition));
    }
  }
}
const header = [
  '# Every operation supported by the API, ready to paste into Apollo Sandbox',
  '# (http://localhost:3000/graphql). Fragments are declared once at the top and',
  '# reused by the operations below. Generated by `npm run docs`; do not edit by hand.',
  '# Protected operations need the header: Authorization: Bearer <token>',
].join('\n');
writeFileSync(
  join(docsDir, 'operations.graphql'),
  [
    header,
    '# ---------- Fragments ----------',
    ...fragmentBlocks.values(),
    '# ---------- Operations ----------',
    ...operationBlocks,
  ].join('\n\n') + '\n',
);

console.log(
  `Wrote ${requests.length} Postman requests and ${operationBlocks.length} operations to docs/`,
);
