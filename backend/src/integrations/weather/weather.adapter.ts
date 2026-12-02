import { Injectable } from '@nestjs/common';
import { ObservationQualityStatus } from '@prisma/client';
import { z } from 'zod';
import { AppConfigService } from '@config/app-config.service';
import {
  APPROVED_RWANDA_AREA_CODES,
  CANONICAL_RWANDA_AREA_CODES,
  resolveRwandaAreaSpec,
} from '@common/constants/rwanda-areas.constant';
import {
  DependencyUnavailableException,
  ValidationDomainException,
} from '@common/errors/app.exception';

export { APPROVED_RWANDA_AREA_CODES, CANONICAL_RWANDA_AREA_CODES };
export type ApprovedRwandaAreaCode = string;

export const ENVIRONMENTAL_PROVIDER_ADAPTER = Symbol('ENVIRONMENTAL_PROVIDER_ADAPTER');

export interface NormalizedEnvironmentalObservation {
  readonly dataSourceCode: string;
  readonly observationType: 'rainfall' | 'temperature' | 'pm25';
  readonly locationAreaId: string;
  readonly value: number;
  readonly unit: string;
  readonly qualityStatus: ObservationQualityStatus;
  readonly observedAt: Date;
  readonly sourceTimestamp: Date;
}

export interface EnvironmentalProviderAdapter {
  fetchAreaObservations(
    areaCode: string,
    referenceTime?: Date,
  ): Promise<NormalizedEnvironmentalObservation[]>;
}

const openMeteoWeatherSchema = z.object({
  current: z.object({
    time: z.string().optional(),
    temperature_2m: z.number().finite(),
    precipitation: z.number().finite().min(0),
  }),
});

const openMeteoAirQualitySchema = z.object({
  current: z.object({
    time: z.string().optional(),
    pm2_5: z.number().finite().min(0),
  }),
});

async function fetchJsonWithRetry(url: string, timeoutMs: number): Promise<unknown> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`Upstream HTTP ${response.status}`);
      }
      return await response.json();
    } catch (err) {
      lastError = err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError;
}

function parseSourceTimestamp(rawTime: string | undefined, fallback: Date): Date {
  if (!rawTime) {
    return fallback;
  }
  const isoCandidate =
    rawTime.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(rawTime) ? rawTime : `${rawTime}:00Z`;
  const parsed = new Date(isoCandidate);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

/**
 * Production HTTP adapter for coarse district-level meteorological & air-quality feeds
 * (Open-Meteo compatible JSON schema, INTEGRATIONS.md §8, NFR-005, T-036).
 *
 * - Transmits ONLY static administrative-district centroid coordinates — zero citizen identifiers or GPS.
 * - Never fabricates readings when `WEATHER_API_BASE_URL` is unset or unreachable.
 */
@Injectable()
export class HttpEnvironmentalProviderAdapter implements EnvironmentalProviderAdapter {
  constructor(private readonly config: AppConfigService) {}

  async fetchAreaObservations(
    areaCode: string,
    referenceTime = new Date(),
  ): Promise<NormalizedEnvironmentalObservation[]> {
    const areaSpec = resolveRwandaAreaSpec(areaCode);
    if (!areaSpec) {
      throw new ValidationDomainException('Unapproved administrative area code.', [
        { field: 'area_code', reason: 'unapproved_area_code' },
      ]);
    }

    const weatherBaseUrl = this.config.weatherApiBaseUrl;
    if (!weatherBaseUrl) {
      throw new DependencyUnavailableException(
        'External meteorological provider endpoint (WEATHER_API_BASE_URL) is not configured.',
      );
    }

    const timeoutMs = this.config.externalHttpTimeoutMs;
    const weatherUrl = new URL(weatherBaseUrl);
    if (weatherUrl.pathname === '/' || weatherUrl.pathname === '') {
      weatherUrl.pathname = '/v1/forecast';
    }
    weatherUrl.searchParams.set('latitude', areaSpec.centroidLatitude.toFixed(4));
    weatherUrl.searchParams.set('longitude', areaSpec.centroidLongitude.toFixed(4));
    weatherUrl.searchParams.set('current', 'temperature_2m,precipitation');
    weatherUrl.searchParams.set('timezone', 'UTC');

    let weatherPayload: z.infer<typeof openMeteoWeatherSchema>;
    try {
      const rawWeather = await fetchJsonWithRetry(weatherUrl.toString(), timeoutMs);
      weatherPayload = openMeteoWeatherSchema.parse(rawWeather);
    } catch {
      throw new DependencyUnavailableException(
        'External meteorological provider is temporarily unavailable or returned malformed data.',
      );
    }

    const weatherObservedAt = parseSourceTimestamp(weatherPayload.current.time, referenceTime);
    const observations: NormalizedEnvironmentalObservation[] = [
      {
        dataSourceCode: this.config.environmentalSourceCodeMeteo,
        observationType: 'rainfall',
        locationAreaId: areaSpec.canonicalCode,
        value: Math.round(weatherPayload.current.precipitation * 100) / 100,
        unit: 'mm',
        qualityStatus: ObservationQualityStatus.observed,
        observedAt: weatherObservedAt,
        sourceTimestamp: weatherObservedAt,
      },
      {
        dataSourceCode: this.config.environmentalSourceCodeMeteo,
        observationType: 'temperature',
        locationAreaId: areaSpec.canonicalCode,
        value: Math.round(weatherPayload.current.temperature_2m * 100) / 100,
        unit: 'celsius',
        qualityStatus: ObservationQualityStatus.observed,
        observedAt: weatherObservedAt,
        sourceTimestamp: weatherObservedAt,
      },
    ];

    const airBaseUrl = this.config.airQualityApiBaseUrl;
    if (airBaseUrl) {
      const airUrl = new URL(airBaseUrl);
      if (airUrl.pathname === '/' || airUrl.pathname === '') {
        airUrl.pathname = '/v1/air-quality';
      }
      airUrl.searchParams.set('latitude', areaSpec.centroidLatitude.toFixed(4));
      airUrl.searchParams.set('longitude', areaSpec.centroidLongitude.toFixed(4));
      airUrl.searchParams.set('current', 'pm2_5');
      airUrl.searchParams.set('timezone', 'UTC');

      try {
        const rawAir = await fetchJsonWithRetry(airUrl.toString(), timeoutMs);
        const airPayload = openMeteoAirQualitySchema.parse(rawAir);
        const airObservedAt = parseSourceTimestamp(airPayload.current.time, referenceTime);
        observations.push({
          dataSourceCode: this.config.environmentalSourceCodeAir,
          observationType: 'pm25',
          locationAreaId: areaSpec.canonicalCode,
          value: Math.round(airPayload.current.pm2_5 * 100) / 100,
          unit: 'ug/m3',
          qualityStatus: ObservationQualityStatus.observed,
          observedAt: airObservedAt,
          sourceTimestamp: airObservedAt,
        });
      } catch {
        throw new DependencyUnavailableException(
          'External air-quality provider is temporarily unavailable or returned malformed data.',
        );
      }
    }

    return observations;
  }
}
