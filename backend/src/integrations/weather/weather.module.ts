import { Module } from '@nestjs/common';
import {
  ENVIRONMENTAL_PROVIDER_ADAPTER,
  HttpEnvironmentalProviderAdapter,
} from './weather.adapter';

@Module({
  providers: [
    HttpEnvironmentalProviderAdapter,
    {
      provide: ENVIRONMENTAL_PROVIDER_ADAPTER,
      useExisting: HttpEnvironmentalProviderAdapter,
    },
  ],
  exports: [ENVIRONMENTAL_PROVIDER_ADAPTER, HttpEnvironmentalProviderAdapter],
})
export class WeatherIntegrationModule {}
