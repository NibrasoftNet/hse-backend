import { describe, expect, it } from 'vitest';
import { SnakeCaseNamingStrategy } from './snake-case-naming.strategy.js';

describe('SnakeCaseNamingStrategy', () => {
  const strategy = new SnakeCaseNamingStrategy();

  it('converts entity names to snake_case table names', () => {
    expect(strategy.tableName('UserProfile', undefined)).toBe('user_profile');
    expect(strategy.tableName('HSEFinding', undefined)).toBe('hse_finding');
  });

  it('keeps an explicit table name', () => {
    expect(strategy.tableName('UserProfile', 'user_profiles')).toBe(
      'user_profiles',
    );
  });

  it('converts properties and relations to snake_case', () => {
    expect(strategy.columnName('createdAt', undefined, [])).toBe('created_at');
    expect(strategy.columnName('createdAt', 'created_on', [])).toBe(
      'created_on',
    );
    expect(strategy.relationName('createdBy')).toBe('created_by');
    expect(strategy.joinColumnName('user', 'id')).toBe('user_id');
  });

  it('converts join tables and join columns to snake_case', () => {
    expect(
      strategy.joinTableName('user', 'role', 'assignedRoles', 'users'),
    ).toBe('user_assigned_roles_role');
    expect(strategy.joinTableColumnName('user_role', 'userId')).toBe(
      'user_role_user_id',
    );
    expect(strategy.joinTableInverseColumnName('user_role', 'roleId')).toBe(
      'user_role_role_id',
    );
  });
});
