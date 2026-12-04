/**
 * Stable error codes exposed in `errors[].extensions.code`.
 * Clients should branch on these codes instead of parsing messages.
 */
export enum ErrorCode {
  BadUserInput = 'BAD_USER_INPUT',
  Unauthenticated = 'UNAUTHENTICATED',
  Forbidden = 'FORBIDDEN',
  NotFound = 'NOT_FOUND',
  Conflict = 'CONFLICT',
  GraphqlValidationFailed = 'GRAPHQL_VALIDATION_FAILED',
  GraphqlParseFailed = 'GRAPHQL_PARSE_FAILED',
  InternalServerError = 'INTERNAL_SERVER_ERROR',
}
