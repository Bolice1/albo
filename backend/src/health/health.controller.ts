import { Controller, Get } from '@nestjs/common';
import { Public } from '@common/decorators/public.decorator';
import { DependencyUnavailableException, ErrorDetail } from '@common/errors/app.exception';
import { PrismaService } from '@database/prisma.service';
import { RedisService } from '@database/redis.service';
import { AiServiceClient } from '@integrations/ai-service/ai-service.client';
import { ObjectStorageService } from '@integrations/storage/object-storage.service';
import {
  EffectiveRuntimeFeatures,
  GovernanceGateService,
} from '@modules/identity-access/governance-gate.service';

export interface LivenessPayload {
  status: 'ok';
  service: 'albo-core-api';
}

export interface ReadinessPayload {
  status: 'ready';
  service: 'albo-core-api';
  dependencies: {
    postgres: 'up' | 'down';
    redis: 'up' | 'down';
    ai_service: 'up' | 'down';
    object_storage: 'up' | 'down';
  };
}

export type RuntimeFeaturesPayload = EffectiveRuntimeFeatures;

@Public()
@Controller('features')
export class FeaturesController {
  constructor(private readonly governanceGateService: GovernanceGateService) {}

  @Get()
  async getFeatures(): Promise<RuntimeFeaturesPayload> {
    return this.governanceGateService.getEffectiveFeatures();
  }
}

@Public()
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly aiServiceClient: AiServiceClient,
    private readonly objectStorage: ObjectStorageService,
  ) {}

  @Get('live')
  getLiveness(): LivenessPayload {
    return {
      status: 'ok',
      service: 'albo-core-api',
    };
  }

  @Get('ready')
  async getReadiness(): Promise<ReadinessPayload> {
    const [postgresUp, redisUp, aiServiceUp, storageUp] = await Promise.all([
      this.prisma.checkReady(),
      this.redis.ping(),
      this.checkAiServiceUp(),
      this.objectStorage.checkReadiness(),
    ]);

    const dependencies: ReadinessPayload['dependencies'] = {
      postgres: postgresUp ? 'up' : 'down',
      redis: redisUp ? 'up' : 'down',
      ai_service: aiServiceUp ? 'up' : 'down',
      object_storage: storageUp ? 'up' : 'down',
    };

    const unhealthyDetails: ErrorDetail[] = [];
    if (!postgresUp) {
      unhealthyDetails.push({ field: 'postgres', reason: 'down' });
    }
    if (!redisUp) {
      unhealthyDetails.push({ field: 'redis', reason: 'down' });
    }
    if (!aiServiceUp) {
      unhealthyDetails.push({ field: 'ai_service', reason: 'down' });
    }
    if (!storageUp) {
      unhealthyDetails.push({ field: 'object_storage', reason: 'down' });
    }

    if (unhealthyDetails.length > 0) {
      throw new DependencyUnavailableException(
        'One or more required dependencies are unavailable.',
        unhealthyDetails,
      );
    }

    return {
      status: 'ready',
      service: 'albo-core-api',
      dependencies,
    };
  }

  private async checkAiServiceUp(): Promise<boolean> {
    try {
      const health = await this.aiServiceClient.checkHealth();
      return health.status === 'ok';
    } catch {
      return false;
    }
  }
}
