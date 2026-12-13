import { ZodError } from 'zod';

export function notFoundHandler(_req, res) {
  res.status(404).json({
    error: 'NOT_FOUND',
    message: 'Route not found'
  });
}

// Section 6.1: Safe error responses without stack traces
export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Validation failed',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
    });
  }

  // Prisma unique constraint violation
  if (err?.code === 'P2002') {
    return res.status(409).json({
      error: 'CONFLICT',
      message: 'Resource already exists'
    });
  }

  if (err?.code === 'P2025') {
    return res.status(404).json({
      error: 'NOT_FOUND',
      message: 'Resource not found'
    });
  }

  const status = Number.isInteger(err?.status) ? err.status : 500;
  const code = err?.code && status < 500 ? err.code : status >= 500 ? 'INTERNAL_ERROR' : 'ERROR';
  const message =
    status >= 500 ? 'An unexpected error occurred' : err?.message || 'Request failed';

  if (status >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('[server error]', err?.message || 'Unknown error');
  }

  return res.status(status).json({
    error: code,
    message
  });
}
