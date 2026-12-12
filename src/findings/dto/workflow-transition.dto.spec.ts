import { describe, expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ApproveFindingDto,
  CloseFindingDto,
  DecideExtensionDto,
  RejectFindingDto,
  ReturnFindingDto,
  SubmitResponseDto,
  WithdrawFindingDto,
} from './workflow-transition.dto.js';

/**
 * The contract of the signed and the commented lifecycle actions.
 *
 * Every action that carries an electronic signature or a mandatory comment
 * refuses the request before the service is reached, so an unsigned decision
 * can never be recorded.
 */
async function validationErrors(
  dto: object,
): Promise<Record<string, string[]>> {
  const errors = await validate(dto as object, {
    whitelist: true,
    forbidUnknownValues: true,
  });

  const result: Record<string, string[]> = {};
  for (const error of errors) {
    result[error.property] = Object.values(error.constraints ?? {});
  }
  return result;
}

describe('workflow transition contract', () => {
  it('refuses an approval without an approver signature', async () => {
    const errors = await validationErrors(
      plainToInstance(ApproveFindingDto, { comment: 'Approved.' }),
    );

    expect(errors.approverSignature).toBeDefined();
  });

  it('refuses an approval with an empty approver signature', async () => {
    const errors = await validationErrors(
      plainToInstance(ApproveFindingDto, { approverSignature: '' }),
    );

    expect(errors.approverSignature).toBeDefined();
  });

  it('refuses a response without a supervisor signature', async () => {
    const errors = await validationErrors(
      plainToInstance(SubmitResponseDto, {
        correctiveAction: 'Guardrail installed.',
        preventiveAction: 'Weekly inspection added.',
        completionTime: '2026-12-04T06:00:00.000Z',
      }),
    );

    expect(errors.supervisorSignature).toBeDefined();
  });

  it('refuses a closure without a verifier signature', async () => {
    const errors = await validationErrors(
      plainToInstance(CloseFindingDto, {
        preventiveCompletionTime: '2026-12-10T06:00:00.000Z',
        comment: 'The barrier was inspected and signed off.',
      }),
    );

    expect(errors.verifierSignature).toBeDefined();
  });

  it('refuses a closure without the completion time or the comment', async () => {
    const errors = await validationErrors(
      plainToInstance(CloseFindingDto, {
        verifierSignature: 'V. Verifier',
      }),
    );

    expect(errors.preventiveCompletionTime).toBeDefined();
    expect(errors.comment).toBeDefined();
  });

  it('refuses a return without a reason', async () => {
    const errors = await validationErrors(
      plainToInstance(ReturnFindingDto, { reason: '' }),
    );

    expect(errors.reason).toBeDefined();
  });

  it('refuses a rejection with fewer than twenty characters', async () => {
    const errors = await validationErrors(
      plainToInstance(RejectFindingDto, { reason: 'Too short' }),
    );

    expect(errors.reason?.[0]).toContain('at least 20 characters');
  });

  it('refuses a withdrawal without a reason', async () => {
    const errors = await validationErrors(
      plainToInstance(WithdrawFindingDto, {}),
    );

    expect(errors.reason).toBeDefined();
  });

  it('refuses an extension decision without a comment', async () => {
    const errors = await validationErrors(
      plainToInstance(DecideExtensionDto, { approved: true }),
    );

    expect(errors.comment).toBeDefined();
  });

  it('accepts a complete signed approval', async () => {
    const errors = await validationErrors(
      plainToInstance(ApproveFindingDto, {
        approverSignature: 'A. Approver',
        comment: 'Approved for dispatch.',
      }),
    );

    expect(errors).toEqual({});
  });

  it('accepts a complete signed closure', async () => {
    const errors = await validationErrors(
      plainToInstance(CloseFindingDto, {
        preventiveCompletionTime: '2026-12-10T06:00:00.000Z',
        comment: 'The barrier was inspected and signed off.',
        verifierSignature: 'V. Verifier',
      }),
    );

    expect(errors).toEqual({});
  });
});
