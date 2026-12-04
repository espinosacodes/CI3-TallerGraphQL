import { HttpException, HttpStatus, Logger } from '@nestjs/common';
import { GraphQLFormattedError } from 'graphql';
import { ErrorCode } from './error-codes.enum';

const logger = new Logger('GraphQLError');

/** Maps HTTP statuses raised by Nest exceptions to GraphQL error codes. */
const STATUS_TO_CODE: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: ErrorCode.BadUserInput,
  [HttpStatus.UNAUTHORIZED]: ErrorCode.Unauthenticated,
  [HttpStatus.FORBIDDEN]: ErrorCode.Forbidden,
  [HttpStatus.NOT_FOUND]: ErrorCode.NotFound,
  [HttpStatus.CONFLICT]: ErrorCode.Conflict,
};

/** Codes produced by Apollo itself that are safe to return untouched. */
const PASSTHROUGH_CODES = new Set<string>([
  ErrorCode.GraphqlValidationFailed,
  ErrorCode.GraphqlParseFailed,
  ErrorCode.BadUserInput,
  'BAD_REQUEST',
  'PERSISTED_QUERY_NOT_FOUND',
]);

/** Shape of the `response` object carried by Nest HttpExceptions. */
interface HttpExceptionResponse {
  statusCode?: number;
  message?: string | string[];
  error?: string;
}

/**
 * Normalizes every error leaving the API into one predictable shape:
 *
 * ```json
 * { "message": "...", "path": [...], "extensions": { "code": "NOT_FOUND", "statusCode": 404, "details": [...] } }
 * ```
 *
 * - Nest `HttpException`s keep their message and get a stable `code`.
 * - class-validator failures expose every message in `details`.
 * - Unknown errors are logged and hidden behind a generic message so
 *   internals (SQL, stack traces) never reach the client.
 */
export function formatGraphqlError(
  formatted: GraphQLFormattedError,
  error: unknown,
): GraphQLFormattedError {
  const original = extractOriginalError(error);

  if (original instanceof HttpException) {
    const status = original.getStatus();
    const response = original.getResponse() as HttpExceptionResponse | string;
    const messages =
      typeof response === 'string'
        ? [response]
        : Array.isArray(response.message)
          ? response.message
          : [response.message ?? original.message];

    return {
      message: messages.length > 1 ? 'Input validation failed' : messages[0],
      locations: formatted.locations,
      path: formatted.path,
      extensions: {
        code: STATUS_TO_CODE[status] ?? ErrorCode.InternalServerError,
        statusCode: status,
        ...(messages.length > 1 ? { details: messages } : {}),
      },
    };
  }

  const code = formatted.extensions?.code;
  if (typeof code === 'string' && PASSTHROUGH_CODES.has(code)) {
    return {
      message: formatted.message,
      locations: formatted.locations,
      path: formatted.path,
      extensions: {
        code: code === 'BAD_REQUEST' ? ErrorCode.BadUserInput : code,
        statusCode: HttpStatus.BAD_REQUEST,
      },
    };
  }

  logger.error(formatted.message, (original as Error | undefined)?.stack);
  return {
    message: 'Internal server error',
    path: formatted.path,
    extensions: {
      code: ErrorCode.InternalServerError,
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
    },
  };
}

/** Apollo wraps resolver errors in a GraphQLError; unwrap to the thrown value. */
function extractOriginalError(error: unknown): unknown {
  if (error && typeof error === 'object' && 'originalError' in error) {
    const inner = (error as { originalError?: unknown }).originalError;
    if (inner) return inner;
  }
  return error;
}
