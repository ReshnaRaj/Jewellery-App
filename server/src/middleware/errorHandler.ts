import type { Request, Response, NextFunction } from 'express';

export function errorHandler(err: any, req: Request, res: Response, _next: NextFunction) {
  // Basic known cases
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON' });
  }

  if (err?.code === 'ECONNREFUSED') {
    return res.status(503).json({ error: 'Database connection failed' });
  }

  const status = err?.status || 500;
  const message = process.env.NODE_ENV === 'production' ? 'Internal server error' : err?.message || 'Internal server error';
  return res.status(status).json({ error: message });
}


