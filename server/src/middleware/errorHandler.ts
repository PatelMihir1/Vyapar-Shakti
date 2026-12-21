import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation error',
      details: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
    });
  }
  const message = err instanceof Error ? err.message : 'Internal server error';
  console.error('[API Error]', err);
  return res.status(500).json({
    error: process.env.NODE_ENV === 'production' ? 'Something went wrong on the server.' : message,
  });
}
