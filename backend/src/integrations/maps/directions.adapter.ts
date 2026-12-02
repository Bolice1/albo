import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { AppConfigService } from '@config/app-config.service';

export const DIRECTIONS_ADAPTER = Symbol('DIRECTIONS_ADAPTER');

export type TravelMode = 'driving' | 'walking';

export interface CoarseCoordinate {
  latitude: number;
  longitude: number;
}

/**
 * Privacy-preserving directions input (FR-028, T-025, T-036):
 * Contains ONLY coarse origin and facility destination coordinates — never user IDs,
 * names, tokens, or health attributes. Caller coordinates are never persisted or logged.
 */
export interface DirectionsRequest {
  origin: CoarseCoordinate;
  destination: CoarseCoordinate;
  travelMode?: TravelMode;
}

export interface DirectionsSummaryResult {
  directions_available: boolean;
  provider_name: string;
  distance_km: number | null;
  estimated_travel_minutes: number | null;
  travel_mode: TravelMode;
  route_summary_note: string;
  unavailable_reason?: string | null;
}

export interface DirectionsAdapter {
  computeDirectionsSummary(request: DirectionsRequest): Promise<DirectionsSummaryResult>;
}

const EARTH_RADIUS_KM = 6371;
const MAX_ROUTING_DISTANCE_KM = 500;

const osrmRouteSchema = z.object({
  code: z.string(),
  routes: z
    .array(
      z.object({
        distance: z.number().finite().min(0),
        duration: z.number().finite().min(0),
      }),
    )
    .min(1),
});

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function isValidCoordinate(coord: CoarseCoordinate): boolean {
  return (
    Number.isFinite(coord.latitude) &&
    Number.isFinite(coord.longitude) &&
    coord.latitude >= -90 &&
    coord.latitude <= 90 &&
    coord.longitude >= -180 &&
    coord.longitude <= 180
  );
}

function roundCoarseCoordinate(value: number): number {
  // Round to 3 decimal places (~110m coarse resolution) before contacting external routing API (DP-001)
  return Math.round(value * 1000) / 1000;
}

function straightLineDistanceKm(origin: CoarseCoordinate, destination: CoarseCoordinate): number {
  const dLat = toRadians(destination.latitude - origin.latitude);
  const dLon = toRadians(destination.longitude - origin.longitude);
  const lat1 = toRadians(origin.latitude);
  const lat2 = toRadians(destination.latitude);
  const haversine =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

export function buildUnavailableDirectionsSummary(
  travelMode: TravelMode = 'driving',
  reason = 'DIRECTIONS_PROVIDER_UNAVAILABLE',
): DirectionsSummaryResult {
  return {
    directions_available: false,
    provider_name: 'osrm_compatible_routing_v1',
    distance_km: null,
    estimated_travel_minutes: null,
    travel_mode: travelMode,
    route_summary_note:
      'Directions are currently unavailable. Use the verified facility address and contact details provided, and call ahead to confirm service availability.',
    unavailable_reason: reason,
  };
}

/**
 * Production HTTP routing adapter speaking standard OSRM `/route/v1/{profile}/{lon1},{lat1};{lon2},{lat2}`
 * (FR-028, NFR-005, SYSTEM_DESIGN.md §16).
 *
 * Sends ONLY coarse rounded coordinates with strict timeout and degrades safely to
 * `directions_available: false` when `ROUTING_API_BASE_URL` is unconfigured or unreachable.
 */
@Injectable()
export class HttpDirectionsAdapter implements DirectionsAdapter {
  constructor(private readonly config: AppConfigService) {}

  async computeDirectionsSummary(request: DirectionsRequest): Promise<DirectionsSummaryResult> {
    const travelMode: TravelMode = request.travelMode ?? 'driving';

    if (!isValidCoordinate(request.origin) || !isValidCoordinate(request.destination)) {
      return buildUnavailableDirectionsSummary(travelMode, 'INVALID_ROUTING_COORDINATES');
    }

    if (straightLineDistanceKm(request.origin, request.destination) > MAX_ROUTING_DISTANCE_KM) {
      return buildUnavailableDirectionsSummary(travelMode, 'OUTSIDE_SUPPORTED_ROUTING_BOUNDS');
    }

    const baseUrl = this.config.routingApiBaseUrl;
    if (!baseUrl) {
      return buildUnavailableDirectionsSummary(travelMode, 'DIRECTIONS_PROVIDER_NOT_CONFIGURED');
    }

    const profile = travelMode === 'walking' ? 'foot' : 'driving';
    const origLat = roundCoarseCoordinate(request.origin.latitude);
    const origLon = roundCoarseCoordinate(request.origin.longitude);
    const destLat = roundCoarseCoordinate(request.destination.latitude);
    const destLon = roundCoarseCoordinate(request.destination.longitude);

    const url = `${baseUrl.replace(/\/+$/, '')}/route/v1/${profile}/${origLon},${origLat};${destLon},${destLat}?overview=false`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.externalHttpTimeoutMs);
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
        return buildUnavailableDirectionsSummary(travelMode, 'DIRECTIONS_PROVIDER_UNAVAILABLE');
      }
      const parsed = osrmRouteSchema.safeParse(await response.json());
      if (!parsed.success || parsed.data.code.toLowerCase() !== 'ok') {
        return buildUnavailableDirectionsSummary(travelMode, 'DIRECTIONS_ROUTE_NOT_FOUND');
      }
      const primaryRoute = parsed.data.routes[0];
      const distanceKm = Math.round((primaryRoute.distance / 1000) * 10) / 10;
      const estimatedTravelMinutes = Math.max(1, Math.round(primaryRoute.duration / 60));

      return {
        directions_available: true,
        provider_name: 'osrm_compatible_routing_v1',
        distance_km: distanceKm,
        estimated_travel_minutes: estimatedTravelMinutes,
        travel_mode: travelMode,
        route_summary_note:
          'Coarse route summary from configured routing service. Travel estimates do not confirm real-time facility hours, staffing, or emergency readiness.',
        unavailable_reason: null,
      };
    } catch {
      return buildUnavailableDirectionsSummary(travelMode, 'DIRECTIONS_PROVIDER_UNAVAILABLE');
    } finally {
      clearTimeout(timer);
    }
  }
}
