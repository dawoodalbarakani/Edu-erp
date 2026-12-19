import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

@Injectable()
export class CorrelationIdMiddleware implements NestMiddleware {
  use(req: Request & { correlationId?: string }, res: Response, next: NextFunction) {
    const incoming = req.headers['x-correlation-id'];
    const id = typeof incoming === 'string' && incoming.trim().length > 0 ? incoming.trim().slice(0, 64) : randomUUID();
    req.correlationId = id;
    res.setHeader('X-Correlation-Id', id);
    next();
  }
}
