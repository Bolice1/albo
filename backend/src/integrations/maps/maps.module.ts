import { Module } from '@nestjs/common';
import { DIRECTIONS_ADAPTER, HttpDirectionsAdapter } from './directions.adapter';

@Module({
  providers: [
    HttpDirectionsAdapter,
    {
      provide: DIRECTIONS_ADAPTER,
      useExisting: HttpDirectionsAdapter,
    },
  ],
  exports: [DIRECTIONS_ADAPTER, HttpDirectionsAdapter],
})
export class MapsModule {}
