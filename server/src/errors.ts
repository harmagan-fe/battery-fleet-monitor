import type { ApiError } from '@bfm/shared';
import type { FastifyError, FastifyInstance } from 'fastify';

export class HttpError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

/** Every failed request gets the same JSON shape: { error: { code, message } }. */
export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error: FastifyError | HttpError, request, reply) => {
    const send = (status: number, code: string, message: string) =>
      reply.status(status).send({ error: { code, message } } satisfies ApiError);

    if (error instanceof HttpError) return send(error.statusCode, error.code, error.message);
    if ('validation' in error && error.validation) {
      return send(400, 'invalid_request', error.message);
    }
    if (error.statusCode && error.statusCode < 500) {
      return send(error.statusCode, 'bad_request', error.message);
    }

    // Details go to the log only; the client must not see SQL or stack traces.
    request.log.error(error);
    return send(500, 'internal_error', 'Something went wrong on the server');
  });
}
