import { describe, expect, it } from 'vitest';

import { isManagementApi } from './management-api.js';

describe('isManagementApi', () => {
  it('recognizes KumpeCloud and legacy Logto indicators', () => {
    expect(isManagementApi('https://default.kumpe.app/api')).toBe(true);
    expect(isManagementApi('https://default.logto.app/api')).toBe(true);
    expect(isManagementApi('https://auth.stage.kumpe.app/api')).toBe(false);
    expect(isManagementApi('https://default.kumpe.app/me')).toBe(false);
  });

  it('locks only the current tenant Management API, not every kumpe.app API', () => {
    expect(isManagementApi('https://default.kumpe.app/api', 'default')).toBe(true);
    expect(isManagementApi('https://default.logto.app/api', 'default')).toBe(true);
    expect(isManagementApi('https://mallowanceviewer.kumpe.app/api', 'default')).toBe(false);
    expect(isManagementApi('https://auth.stage.kumpe.app/api', 'default')).toBe(false);
    expect(isManagementApi('https://default.kumpe.app/me', 'default')).toBe(false);
  });

  it('keeps every tenant Management API locked inside the admin tenant', () => {
    expect(isManagementApi('https://other.kumpe.app/api', 'admin')).toBe(true);
    expect(isManagementApi('https://other.logto.app/api', 'admin')).toBe(true);
    expect(isManagementApi('https://auth.stage.kumpe.app/api', 'admin')).toBe(false);
  });
});
