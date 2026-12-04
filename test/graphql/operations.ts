import {
  AUTH_FIELDS,
  COMMENT_FIELDS,
  DELETE_FIELDS,
  PROJECT_FIELDS,
  REACTION_SUMMARY_FIELDS,
  TASK_FIELDS,
  USER_FIELDS,
} from './fragments';

const withFragments = (body: string, ...fragments: string[]): string =>
  [body.trim(), ...fragments.map((f) => f.trim())].join('\n\n');

// ---------- Auth ----------

export const SIGNUP = withFragments(
  `
mutation Signup($input: SignupInput!) {
  signup(input: $input) {
    ...AuthFields
  }
}`,
  AUTH_FIELDS,
  USER_FIELDS,
);

export const LOGIN = withFragments(
  `
mutation Login($input: LoginInput!) {
  login(input: $input) {
    ...AuthFields
  }
}`,
  AUTH_FIELDS,
  USER_FIELDS,
);

export const ME = withFragments(
  `
query Me {
  me {
    ...UserFields
    projects {
      id
      name
      status
    }
  }
}`,
  USER_FIELDS,
);

export const REVALIDATE_TOKEN = withFragments(
  `
query RevalidateToken {
  revalidateToken {
    ...AuthFields
  }
}`,
  AUTH_FIELDS,
  USER_FIELDS,
);

// ---------- Users ----------

export const USERS = withFragments(
  `
query Users($limit: Int, $offset: Int) {
  users(limit: $limit, offset: $offset) {
    ...UserFields
  }
}`,
  USER_FIELDS,
);

export const USER = withFragments(
  `
query User($id: ID!) {
  user(id: $id) {
    ...UserFields
  }
}`,
  USER_FIELDS,
);

export const CREATE_USER = withFragments(
  `
mutation CreateUser($input: CreateUserInput!) {
  createUser(input: $input) {
    ...UserFields
  }
}`,
  USER_FIELDS,
);

export const UPDATE_USER = withFragments(
  `
mutation UpdateUser($id: ID!, $input: UpdateUserInput!) {
  updateUser(id: $id, input: $input) {
    ...UserFields
  }
}`,
  USER_FIELDS,
);

export const REMOVE_USER = withFragments(
  `
mutation RemoveUser($id: ID!) {
  removeUser(id: $id) {
    ...DeleteFields
  }
}`,
  DELETE_FIELDS,
);

// ---------- Projects ----------

export const PROJECTS = withFragments(
  `
query Projects($status: ProjectStatus, $search: String, $ownerId: ID, $limit: Int, $offset: Int) {
  projects(status: $status, search: $search, ownerId: $ownerId, limit: $limit, offset: $offset) {
    ...ProjectFields
    taskCount
  }
}`,
  PROJECT_FIELDS,
  USER_FIELDS,
);

/** One round trip returns the project, its tasks and each task's comments. */
export const PROJECT_DETAIL = withFragments(
  `
query ProjectDetail($id: ID!) {
  project(id: $id) {
    ...ProjectFields
    taskCount
    doneCount: taskCount(status: DONE)
    tasks {
      ...TaskFields
      comments {
        ...CommentFields
      }
    }
  }
}`,
  PROJECT_FIELDS,
  TASK_FIELDS,
  COMMENT_FIELDS,
  REACTION_SUMMARY_FIELDS,
  USER_FIELDS,
);

export const CREATE_PROJECT = withFragments(
  `
mutation CreateProject($input: CreateProjectInput!, $ownerId: ID) {
  createProject(input: $input, ownerId: $ownerId) {
    ...ProjectFields
  }
}`,
  PROJECT_FIELDS,
  USER_FIELDS,
);

export const UPDATE_PROJECT = withFragments(
  `
mutation UpdateProject($id: ID!, $input: UpdateProjectInput!) {
  updateProject(id: $id, input: $input) {
    ...ProjectFields
  }
}`,
  PROJECT_FIELDS,
  USER_FIELDS,
);

export const REMOVE_PROJECT = withFragments(
  `
mutation RemoveProject($id: ID!) {
  removeProject(id: $id) {
    ...DeleteFields
  }
}`,
  DELETE_FIELDS,
);

// ---------- Tasks ----------

export const TASKS = withFragments(
  `
query Tasks($projectId: ID!, $status: TaskStatus, $priority: TaskPriority) {
  tasks(projectId: $projectId, status: $status, priority: $priority) {
    ...TaskFields
  }
}`,
  TASK_FIELDS,
  USER_FIELDS,
);

export const MY_TASKS = withFragments(
  `
query MyTasks($status: TaskStatus) {
  myTasks(status: $status) {
    ...TaskFields
    project {
      id
      name
    }
  }
}`,
  TASK_FIELDS,
  USER_FIELDS,
);

export const TASK = withFragments(
  `
query Task($id: ID!) {
  task(id: $id) {
    ...TaskFields
    project {
      id
      name
    }
    comments {
      ...CommentFields
    }
  }
}`,
  TASK_FIELDS,
  COMMENT_FIELDS,
  REACTION_SUMMARY_FIELDS,
  USER_FIELDS,
);

export const CREATE_TASK = withFragments(
  `
mutation CreateTask($input: CreateTaskInput!) {
  createTask(input: $input) {
    ...TaskFields
  }
}`,
  TASK_FIELDS,
  USER_FIELDS,
);

export const UPDATE_TASK = withFragments(
  `
mutation UpdateTask($id: ID!, $input: UpdateTaskInput!) {
  updateTask(id: $id, input: $input) {
    ...TaskFields
  }
}`,
  TASK_FIELDS,
  USER_FIELDS,
);

export const REMOVE_TASK = withFragments(
  `
mutation RemoveTask($id: ID!) {
  removeTask(id: $id) {
    ...DeleteFields
  }
}`,
  DELETE_FIELDS,
);

// ---------- Comments and reactions ----------

export const COMMENTS = withFragments(
  `
query Comments($taskId: ID!, $limit: Int, $offset: Int) {
  comments(taskId: $taskId, limit: $limit, offset: $offset) {
    ...CommentFields
  }
}`,
  COMMENT_FIELDS,
  REACTION_SUMMARY_FIELDS,
  USER_FIELDS,
);

export const CREATE_COMMENT = withFragments(
  `
mutation CreateComment($input: CreateCommentInput!) {
  createComment(input: $input) {
    ...CommentFields
  }
}`,
  COMMENT_FIELDS,
  REACTION_SUMMARY_FIELDS,
  USER_FIELDS,
);

export const UPDATE_COMMENT = withFragments(
  `
mutation UpdateComment($id: ID!, $input: UpdateCommentInput!) {
  updateComment(id: $id, input: $input) {
    ...CommentFields
  }
}`,
  COMMENT_FIELDS,
  REACTION_SUMMARY_FIELDS,
  USER_FIELDS,
);

export const REMOVE_COMMENT = withFragments(
  `
mutation RemoveComment($id: ID!) {
  removeComment(id: $id) {
    ...DeleteFields
  }
}`,
  DELETE_FIELDS,
);

export const TOGGLE_REACTION = withFragments(
  `
mutation ToggleReaction($input: ToggleReactionInput!) {
  toggleReaction(input: $input) {
    id
    reactionSummary {
      ...ReactionSummaryFields
    }
  }
}`,
  REACTION_SUMMARY_FIELDS,
);
