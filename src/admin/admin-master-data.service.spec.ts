import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FindingMasterValueType } from './entities/finding-master-value.entity.js';
import { AdminMasterDataService } from './admin-master-data.service.js';

function createService() {
  const values = {
    create: vi.fn((value) => value),
    find: vi.fn().mockResolvedValue([]),
    findOne: vi.fn(),
    save: vi.fn(async (value) => value),
    remove: vi.fn(),
  };
  const findings = { exists: vi.fn().mockResolvedValue(false) };
  const audit = { record: vi.fn().mockResolvedValue(undefined) };
  const service = new AdminMasterDataService(
    {} as never,
    values as never,
    findings as never,
    {} as never,
    audit as never,
  );

  return { service, values, findings, audit };
}

describe('AdminMasterDataService finding master values', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    [FindingMasterValueType.PROJECT_PHASE, 'Construction'],
    [FindingMasterValueType.FINDING_TYPE, 'Unsafe Act'],
    [FindingMasterValueType.CONSEQUENCE, 'Serious'],
  ])('creates and audits values of type %s', async (type, value) => {
    const { service, values, audit } = createService();

    const created = await service.createMasterValue(
      type,
      { value, sortOrder: 3 },
      'admin-id',
      '/api/v1/admin/master-values',
    );

    expect(values.create).toHaveBeenCalledWith({
      type,
      value,
      sortOrder: 3,
      active: true,
    });
    expect(created).toMatchObject({ type, value, active: true });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: `${type}.created`,
        resourceType: type,
      }),
    );
  });

  it('refuses to delete a consequence used by a finding', async () => {
    const { service, values, findings } = createService();
    values.findOne.mockResolvedValue({
      id: 'value-id',
      type: FindingMasterValueType.CONSEQUENCE,
      value: 'Serious',
    });
    findings.exists.mockResolvedValue(true);

    await expect(
      service.deleteMasterValue(
        'value-id',
        FindingMasterValueType.CONSEQUENCE,
        'admin-id',
      ),
    ).rejects.toThrow('This consequence is used by findings');

    expect(values.remove).not.toHaveBeenCalled();
  });
});
