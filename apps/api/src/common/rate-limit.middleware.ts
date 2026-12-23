import {
  HttpException,
  HttpStatus,
  Injectable,
  NestMiddleware,
} from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';

interface Bucket {
  count: number;
  resetAt: number;
}

const WINDOW_MS = 60_000; // 1 minute
const MAX_REQUESTS = 120;

@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  private readonly buckets = new Map<string, Bucket>();

  use(req: Request, res: Response, next: NextFunction) {
    const key = req.ip ?? req.socket.remoteAddress ?? 'unknown';
    const now = Date.now();
    const existing = this.buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
      res.setHeader('X-RateLimit-Remaining', String(MAX_REQUESTS - 1));
      return next();
    }

    if (existing.count >= MAX_REQUESTS) {
      throw new HttpException(
        'Rate limit exceeded. Please try again shortly.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    existing.count += 1;
    res.setHeader(
      'X-RateLimit-Remaining',
      String(MAX_REQUESTS - existing.count),
    );
    return next();
  }
}
