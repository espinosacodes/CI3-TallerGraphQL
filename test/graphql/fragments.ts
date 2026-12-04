/**
 * Reusable fragments. Every operation below composes these instead of
 * repeating field lists, so adding a field to a type is a one line change.
 */

export const USER_FIELDS = /* GraphQL */ `
  fragment UserFields on User {
    id
    email
    fullName
    role
    isActive
    createdAt
  }
`;

export const PROJECT_FIELDS = /* GraphQL */ `
  fragment ProjectFields on Project {
    id
    name
    description
    status
    startDate
    endDate
    createdAt
    updatedAt
    owner {
      ...UserFields
    }
  }
`;

export const TASK_FIELDS = /* GraphQL */ `
  fragment TaskFields on Task {
    id
    title
    description
    status
    priority
    dueDate
    assignee {
      ...UserFields
    }
  }
`;

export const REACTION_SUMMARY_FIELDS = /* GraphQL */ `
  fragment ReactionSummaryFields on ReactionSummary {
    type
    count
    reactedByMe
  }
`;

export const COMMENT_FIELDS = /* GraphQL */ `
  fragment CommentFields on Comment {
    id
    content
    createdAt
    updatedAt
    author {
      ...UserFields
    }
    reactionSummary {
      ...ReactionSummaryFields
    }
  }
`;

export const AUTH_FIELDS = /* GraphQL */ `
  fragment AuthFields on AuthResponse {
    token
    user {
      ...UserFields
    }
  }
`;

export const DELETE_FIELDS = /* GraphQL */ `
  fragment DeleteFields on DeleteResult {
    id
    deleted
  }
`;
