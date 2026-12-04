import {
  ConflictException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';

const logger = new Logger('DatabaseError');

/** Postgres error code for unique constraint violations. */
const UNIQUE_VIOLATION = '23505';

/**
 * Translates low-level database errors into HTTP exceptions that the
 * GraphQL error formatter knows how to expose. Always throws.
 */
export function handleDatabaseError(error: unknown): never {
  const dbError = error as { code?: string; detail?: string };
  if (dbError?.code === UNIQUE_VIOLATION) {
    throw new ConflictException(
      dbError.detail?.replace(/[()]/g, '') ?? 'Resource already exists',
    );
  }
  logger.error(error);
  throw new InternalServerErrorException('Unexpected database error');
}
