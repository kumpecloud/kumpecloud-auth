import { type CommonQueryMethods, sql } from '@silverhand/slonik';

import { createSkippedForkTables } from './1794295826-reconcile-skipped-fork-tables.js';

/**
 * Restores schema from upstream alterations 1.41.0 through 1.44.0 when those scripts were
 * skipped. Fork `next` alterations advanced the recorded timestamp to 1790000000, so a later
 * upgrade ignores released scripts whose timestamps are at or below that value.
 *
 * Every step checks the catalog first, so databases that already applied the original scripts
 * are left unchanged. Index creation uses `if not exists` for the same reason.
 */

type CatalogColumn = {
  tableName: string;
  columnName: string;
  characterMaximumLength: number | null;
};

const userIdColumns: ReadonlyArray<readonly [table: string, column: string]> = [
  ['users', 'id'],
  ['user_sign_in_countries', 'user_id'],
  ['user_geo_locations', 'user_id'],
  ['trusted_devices', 'user_id'],
  ['user_sso_identities', 'user_id'],
  ['oidc_session_extensions', 'account_id'],
  ['users_roles', 'user_id'],
  ['organization_user_relations', 'user_id'],
  ['organization_role_user_relations', 'user_id'],
  ['organization_invitations', 'inviter_id'],
  ['organization_invitations', 'accepted_user_id'],
  ['subject_tokens', 'user_id'],
  ['verification_statuses', 'user_id'],
  ['verification_records', 'user_id'],
  ['secrets', 'user_id'],
  ['personal_access_tokens', 'user_id'],
  ['application_access_control_user_relations', 'user_id'],
  ['application_user_consent_organizations', 'user_id'],
  ['cimd_grant_organizations', 'user_id'],
  ['daily_active_users', 'user_id'],
  ['aggregated_daily_active_users', 'user_id'],
];

const missingColumns: ReadonlyArray<readonly [table: string, column: string, definition: string]> =
  [
    ['domains', 'verification_files', `jsonb not null default '[]'::jsonb`],
    ['users', 'cimd_client_id', 'varchar(2048)'],
    ['oidc_session_extensions', 'cimd_client_id', 'varchar(2048)'],
    ['sign_in_experiences', 'trusted_device', `jsonb not null default '{}'::jsonb`],
    ['organizations', 'is_trusted_device_allowed', 'boolean not null default true'],
    ['saml_application_configs', 'authn_request_config', 'jsonb'],
  ];

const missingIndexes: ReadonlyArray<readonly [name: string, statement: string]> = [
  [
    'sentinel_activities__created_at',
    'create index if not exists sentinel_activities__created_at on sentinel_activities (created_at)',
  ],
  [
    'service_logs__tenant_id__type__created_at',
    'create index if not exists service_logs__tenant_id__type__created_at on service_logs (tenant_id, type, created_at)',
  ],
  [
    'service_logs__created_at',
    'create index if not exists service_logs__created_at on service_logs (created_at)',
  ],
  [
    'scopes__tenant_id_id',
    'create unique index if not exists scopes__tenant_id_id on scopes (tenant_id, id)',
  ],
  [
    'organization_scopes__tenant_id_id',
    'create unique index if not exists organization_scopes__tenant_id_id on organization_scopes (tenant_id, id)',
  ],
  [
    'oidc_model_instances__model_name_payload_account_id_partial',
    `create index if not exists oidc_model_instances__model_name_payload_account_id_partial
      on oidc_model_instances (tenant_id, model_name, (payload->>'accountId'))
      where payload ? 'accountId'`,
  ],
  [
    'oidc_session_extensions__account_id',
    'create index if not exists oidc_session_extensions__account_id on oidc_session_extensions (account_id)',
  ],
  [
    'service_logs__email__tenant_id__created_at__id',
    `create index if not exists service_logs__email__tenant_id__created_at__id
      on service_logs (tenant_id, created_at desc, id desc)
      where type in ('sendEmail', 'sendEmailFailed')`,
  ],
  [
    'service_logs__email__tenant_id__recipient__created_at__id',
    `create index if not exists service_logs__email__tenant_id__recipient__created_at__id
      on service_logs (tenant_id, lower(payload->'data'->>'to'), created_at desc, id desc)
      where type in ('sendEmail', 'sendEmailFailed')`,
  ],
];

const hasColumn = (columns: readonly CatalogColumn[], tableName: string, columnName: string) =>
  columns.some((column) => column.tableName === tableName && column.columnName === columnName);

const columnLength = (columns: readonly CatalogColumn[], tableName: string, columnName: string) =>
  columns.find((column) => column.tableName === tableName && column.columnName === columnName)
    ?.characterMaximumLength;

const runSequentially = async (
  items: ReadonlyArray<() => Promise<void>>,
  index = 0
): Promise<void> => {
  const item = items[index];

  if (!item) {
    return;
  }

  await item();
  await runSequentially(items, index + 1);
};

type WidenContext = {
  columns: readonly CatalogColumn[];
  tables: ReadonlySet<string>;
  usersIdLength: number;
  organizationUserIdLength: number;
};

const shouldWiden = (context: WidenContext, tableName: string, columnName: string) => {
  const { columns, tables, usersIdLength, organizationUserIdLength } = context;
  const length = columnLength(columns, tableName, columnName);

  if (length !== undefined && length !== null && length < 128) {
    return true;
  }

  if (tableName === 'trusted_devices' && !tables.has('trusted_devices')) {
    return usersIdLength < 128;
  }

  if (tableName === 'cimd_grant_organizations' && !tables.has('cimd_grant_organizations')) {
    return organizationUserIdLength < 128;
  }

  return false;
};

const loadCatalog = async (connection: CommonQueryMethods) => {
  const tableRows = await connection.any<{ tableName: string }>(sql`
    select table_name as "tableName"
    from information_schema.tables
    where table_schema = 'public'
  `);
  const columns = await connection.any<CatalogColumn>(sql`
    select
      table_name as "tableName",
      column_name as "columnName",
      character_maximum_length as "characterMaximumLength"
    from information_schema.columns
    where table_schema = 'public'
  `);
  const indexRows = await connection.any<{ indexname: string }>(sql`
    select indexname
    from pg_indexes
    where schemaname = 'public'
  `);

  return {
    tables: new Set(tableRows.map(({ tableName }) => tableName)),
    columns,
    indexes: new Set(indexRows.map(({ indexname }) => indexname)),
  };
};

export const reconcileSkippedForkSchema = async (connection: CommonQueryMethods) => {
  const { tables, columns, indexes } = await loadCatalog(connection);

  await runSequentially(
    missingColumns.map(([tableName, columnName, definition]) => async () => {
      if (hasColumn(columns, tableName, columnName)) {
        return;
      }

      await connection.query(sql`
        alter table ${sql.identifier([tableName])}
          add column ${sql.identifier([columnName])} ${sql.raw(definition)};
      `);
    })
  );

  await connection.query(sql`
    update account_centers
    set profile_fields = '[{"name": "name"}, {"name": "avatar"}]'::jsonb
    where tenant_id = 'admin'
      and id = 'default'
      and profile_fields is null
  `);

  const createdAccountIdIndex = !indexes.has(
    'oidc_model_instances__model_name_payload_account_id_partial'
  );

  await runSequentially(
    missingIndexes.map(([indexName, statement]) => async () => {
      if (indexes.has(indexName)) {
        return;
      }

      await connection.query(sql`${sql.raw(statement)}`);
    })
  );

  if (indexes.has('service_logs__tenant_id__type')) {
    await connection.query(sql`drop index if exists service_logs__tenant_id__type`);
  }

  if (createdAccountIdIndex) {
    await connection.query(sql`analyze oidc_model_instances`);
  }

  const usersIdLength = columnLength(columns, 'users', 'id') ?? 12;
  const organizationUserIdLength =
    columnLength(columns, 'organization_user_relations', 'user_id') ?? 21;

  await createSkippedForkTables(connection, tables, usersIdLength, organizationUserIdLength);

  await runSequentially(
    userIdColumns.map(([tableName, columnName]) => async () => {
      if (
        !shouldWiden(
          { columns, tables, usersIdLength, organizationUserIdLength },
          tableName,
          columnName
        )
      ) {
        return;
      }

      await connection.query(sql`
        alter table ${sql.identifier([tableName])}
          alter column ${sql.identifier([columnName])} type varchar(128)
      `);
    })
  );
};
