import { CanActivate, ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { RedisService } from '@database/redis.service';
import { AuthenticatedPrincipal } from '../decorators/authenticated-principal.interface';
import { RateLimitExceededException } from '../errors/app.exception';

export const RATE_LIMIT_OPTIONS_KEY = 'rateLimitOptions';

export interface RateLimitOptions {
  category: string;
  limit: number;
  windowSeconds: number;
}

export const RateLimit = (options: RateLimitOptions) =>
  SetMetadata(RATE_LIMIT_OPTIONS_KEY, options);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

const PRE_AUTH_IP_LIMIT_PER_MIN = 600;
const PRE_AUTH_IP_WINDOW_SECONDS = 60;

/**
 * Pre-authentication per-IP rate limiter executed BEFORE `JwtAuthGuard` (`SECURITY.md` §3, `API_DOCUMENTATION.md` §10)
 * so brute-force or malformed token floods cannot bypass rate limiting.
 */
@Injectable()
export class PreAuthIpRateLimitGuard implements CanActivate {
  constructor(private readonly redis: RedisService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    const path = request.path ?? '';
    if (path.startsWith('/health/')) {
      return true;
    }

    const ipKey = request.ip ?? 'anonymous-ip';
    const windowBucket = Math.floor(Date.now() / (PRE_AUTH_IP_WINDOW_SECONDS * 1000));
    const redisKey = `albo:rl:preauth_ip:${ipKey}:${windowBucket}`;

    let count: number;
    let ttlSeconds: number;
    try {
      const result = await this.redis.incrementRateLimitWindow(
        redisKey,
        PRE_AUTH_IP_WINDOW_SECONDS,
      );
      count = result.count;
      ttlSeconds = result.ttlSeconds;
    } catch {
      // Degrade gracefully when Redis is transiently unavailable (health/ready reports degraded status)
      return true;
    }

    if (count > PRE_AUTH_IP_LIMIT_PER_MIN) {
      response.setHeader('Retry-After', String(ttlSeconds));
      throw new RateLimitExceededException();
    }

    return true;
  }
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly redis: RedisService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const options = this.reflector.getAllAndOverride<RateLimitOptions | undefined>(
      RATE_LIMIT_OPTIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!options) {
      return true;
    }

    const http = context.switchToHttp();
    const request = http.getRequest<RequestWithPrincipal>();
    const response = http.getResponse<Response>();

    const actorKey = request.user?.userAccountId ?? request.ip ?? 'anonymous-client';
    const windowBucket = Math.floor(Date.now() / (options.windowSeconds * 1000));
    const redisKey = `albo:rl:${options.category}:${actorKey}:${windowBucket}`;

    let count: number;
    let ttlSeconds: number;
    try {
      const res = await this.redis.incrementRateLimitWindow(redisKey, options.windowSeconds);
      count = res.count;
      ttlSeconds = res.ttlSeconds;
    } catch {
      return true;
    }

    const remaining = Math.max(0, options.limit - count);
    response.setHeader('X-RateLimit-Limit', String(options.limit));
    response.setHeader('X-RateLimit-Remaining', String(remaining));
    response.setHeader('X-RateLimit-Reset', String(ttlSeconds));

    if (count > options.limit) {
      response.setHeader('Retry-After', String(ttlSeconds));
      throw new RateLimitExceededException();
    }

    return true;
  }
}
