import type { Logger } from 'winston';
import { describe, expect, it, vi } from 'vitest';
import { WinstonLoggerService } from './winston-logger.service.js';

describe('WinstonLoggerService', () => {
  it('uses the Nest Winston provider log method for application logs', () => {
    const logger = {
      log: vi.fn(),
      error: vi.fn(),
      warn: vi.fn(),
      debug: vi.fn(),
      verbose: vi.fn(),
      profile: vi.fn(),
    };
    const service = new WinstonLoggerService(
      logger as unknown as Logger,
      logger as unknown as Logger,
    );

    service.log('Application started', { requestId: 'request-id' });

    expect(logger.log).toHaveBeenCalledWith('Application started', {
      data: { requestId: 'request-id' },
    });
  });
});
