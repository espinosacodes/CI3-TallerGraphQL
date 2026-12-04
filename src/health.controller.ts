import { Controller, Get } from '@nestjs/common';

/** Plain REST endpoint used by the cloud provider health checks. */
@Controller('health')
export class HealthController {
  @Get()
  check(): { status: string } {
    return { status: 'ok' };
  }
}
