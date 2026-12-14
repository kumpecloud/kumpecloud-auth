import { createMockPool, createMockQueryResult } from '@silverhand/slonik';
import { describe, expect, it, vi } from 'vitest';

import { reconcileSkippedForkSchema } from './1794295826-reconcile-skipped-fork-schema.js';

const skippedTables = [
  'saml_sso_connector_signing_keys',
  'cimd_user_scopes',
  'cimd_resource_scopes',
  'cimd_organization_scopes',
  'cimd_organization_resource_scopes',
  'cimd_grant_organizations',
  'trusted_devices',
  'cimd_grant_client_snapshots',
] as const;

const skippedColumns = [
  ['domains', 'verification_files'],
  ['users', 'cimd_client_id'],
  ['oidc_session_extensions', 'cimd_client_id'],
  ['sign_in_experiences', 'trusted_device'],
  ['organizations', 'is_trusted_device_allowed'],
  ['saml_application_configs', 'authn_request_config'],
] as const;

const skippedIndexes = [
  'sentinel_activities__created_at',
  'service_logs__tenant_id__type__created_at',
  'service_logs__created_at',
  'scopes__tenant_id_id',
  'organization_scopes__tenant_id_id',
  'oidc_model_instances__model_name_payload_account_id_partial',
  'oidc_session_extensions__account_id',
  'service_logs__email__tenant_id__created_at__id',
  'service_logs__email__tenant_id__recipient__created_at__id',
] as const;

const userIdColumns = [
  ['users', 'id', 12],
  ['trusted_devices', 'user_id', 12],
  ['organization_user_relations', 'user_id', 21],
  ['cimd_grant_organizations', 'user_id', 21],
] as const;

type Catalog = {
  tables: readonly string[];
  columns: ReadonlyArray<{
    tableName: string;
    columnName: string;
    characterMaximumLength: number | null;
  }>;
  indexes: readonly string[];
};

const completeCatalog = (): Catalog => ({
  tables: [...skippedTables],
  columns: [
    ...skippedColumns.map(([tableName, columnName]) => ({
      tableName,
      columnName,
      characterMaximumLength: null,
    })),
    ...userIdColumns.map(([tableName, columnName]) => ({
      tableName,
      columnName,
      characterMaximumLength: 128,
    })),
  ],
  indexes: [...skippedIndexes],
});

const missingCatalog = (): Catalog => ({
  tables: [],
  columns: [
    { tableName: 'users', columnName: 'id', characterMaximumLength: 12 },
    { tableName: 'organization_user_relations', columnName: 'user_id', characterMaximumLength: 21 },
  ],
  indexes: [],
});

const createCatalogPool = (catalog: Catalog) => {
  const query = vi.fn(async (statement: string) => {
    if (statement.includes('from information_schema.tables')) {
      return createMockQueryResult(catalog.tables.map((tableName) => ({ tableName })));
    }

    if (statement.includes('from information_schema.columns')) {
      return createMockQueryResult([...catalog.columns]);
    }

    if (statement.includes('from pg_indexes')) {
      return createMockQueryResult(catalog.indexes.map((indexname) => ({ indexname })));
    }

    if (statement.includes('current_database')) {
      return createMockQueryResult([{ currentDatabase: 'logto' }]);
    }

    return createMockQueryResult([]);
  });

  return {
    pool: createMockPool({ query }),
    query,
  };
};

describe('reconcileSkippedForkSchema()', () => {
  it('creates the schema skipped when fork next alterations advanced the timestamp', async () => {
    expect.hasAssertions();
    const { pool, query } = createCatalogPool(missingCatalog());

    await reconcileSkippedForkSchema(pool);

    const sqlText = query.mock.calls.map(([statement]) => statement).join('\n');

    for (const tableName of skippedTables) {
      expect(
        sqlText.includes(`create table ${tableName}`) ||
          sqlText.includes(`create table "${tableName}"`)
      ).toBe(true);
    }

    for (const [tableName, columnName] of skippedColumns) {
      expect(
        sqlText.includes(`alter table ${tableName}`) ||
          sqlText.includes(`alter table "${tableName}"`)
      ).toBe(true);
      expect(sqlText).toContain(columnName);
    }

    for (const indexName of skippedIndexes) {
      expect(sqlText).toContain(indexName);
    }

    expect(
      sqlText.includes('alter column id type varchar(128)') ||
        sqlText.includes('alter column "id" type varchar(128)')
    ).toBe(true);
    expect(sqlText).toContain('enable row level security');
  });

  it('leaves an already complete schema unchanged', async () => {
    expect.hasAssertions();
    const { pool, query } = createCatalogPool(completeCatalog());

    await reconcileSkippedForkSchema(pool);

    const writes = query.mock.calls
      .map(([statement]) => statement)
      .filter(
        (statement) =>
          statement.includes('create table') ||
          statement.includes('add column') ||
          statement.includes('create index') ||
          statement.includes('create unique index') ||
          statement.includes('alter column')
      );

    expect(writes).toStrictEqual([]);
  });
});
