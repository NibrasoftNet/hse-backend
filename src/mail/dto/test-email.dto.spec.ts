import { describe, expect, it } from 'vitest';
import { validate } from 'class-validator';
import { TestEmailDto } from './test-email.dto.js';

describe('TestEmailDto', () => {
  it('accepts a valid email address', async () => {
    const dto = Object.assign(new TestEmailDto(), {
      email: 'tester@example.com',
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('rejects an invalid email address', async () => {
    const dto = Object.assign(new TestEmailDto(), { email: 'not-an-email' });

    await expect(validate(dto)).resolves.toHaveLength(1);
  });
});
