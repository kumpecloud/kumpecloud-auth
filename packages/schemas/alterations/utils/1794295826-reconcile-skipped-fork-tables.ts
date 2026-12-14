import { type CommonQueryMethods, sql } from '@silverhand/slonik';

import { applyTableRls } from './1704934999-tables.js';

const createTableIfMissing = async (
  connection: CommonQueryMethods,
  tables: ReadonlySet<string>,
  tableName: string,
  statement: ReturnType<typeof sql>
) => {
  if (tables.has(tableName)) {
    return false;
  }

  await connection.query(statement);
  await applyTableRls(connection, tableName);
  return true;
};

const varcharType = (length: number) => sql.raw(`varchar(${length})`);

export const createSkippedForkTables = async (
  connection: CommonQueryMethods,
  tables: ReadonlySet<string>,
  usersIdLength: number,
  organizationUserIdLength: number
) => {
  await createTableIfMissing(
    connection,
    tables,
    'saml_sso_connector_signing_keys',
    sql`
      create table saml_sso_connector_signing_keys (
        id varchar(21) not null,
        tenant_id varchar(21) not null
          references tenants (id) on update cascade on delete cascade,
        sso_connector_id varchar(128) not null
          references sso_connectors (id) on update cascade on delete cascade,
        private_key text not null,
        certificate text not null,
        created_at timestamptz not null default now(),
        expires_at timestamptz not null,
        active boolean not null,
        primary key (tenant_id, sso_connector_id, id)
      )
    `
  );

  if (!tables.has('saml_sso_connector_signing_keys')) {
    await connection.query(sql`
      create unique index saml_sso_connector_signing_keys__unique_active
        on saml_sso_connector_signing_keys (tenant_id, sso_connector_id, active)
        where active
    `);
  }

  await createTableIfMissing(
    connection,
    tables,
    'cimd_user_scopes',
    sql`
      create table cimd_user_scopes (
        tenant_id varchar(21) not null
          references tenants (id) on update cascade on delete cascade,
        user_scope varchar(64) not null,
        primary key (tenant_id, user_scope)
      )
    `
  );

  await createTableIfMissing(
    connection,
    tables,
    'cimd_resource_scopes',
    sql`
      create table cimd_resource_scopes (
        tenant_id varchar(21) not null
          references tenants (id) on update cascade on delete cascade,
        scope_id varchar(21) not null,
        primary key (tenant_id, scope_id),
        foreign key (tenant_id, scope_id)
          references scopes (tenant_id, id) on update cascade on delete cascade
      )
    `
  );

  await createTableIfMissing(
    connection,
    tables,
    'cimd_organization_scopes',
    sql`
      create table cimd_organization_scopes (
        tenant_id varchar(21) not null
          references tenants (id) on update cascade on delete cascade,
        organization_scope_id varchar(21) not null,
        primary key (tenant_id, organization_scope_id),
        foreign key (tenant_id, organization_scope_id)
          references organization_scopes (tenant_id, id) on update cascade on delete cascade
      )
    `
  );

  await createTableIfMissing(
    connection,
    tables,
    'cimd_organization_resource_scopes',
    sql`
      create table cimd_organization_resource_scopes (
        tenant_id varchar(21) not null
          references tenants (id) on update cascade on delete cascade,
        scope_id varchar(21) not null,
        primary key (tenant_id, scope_id),
        foreign key (tenant_id, scope_id)
          references scopes (tenant_id, id) on update cascade on delete cascade
      )
    `
  );

  const grantUserIdLength = organizationUserIdLength >= 128 ? 128 : 21;

  await createTableIfMissing(
    connection,
    tables,
    'cimd_grant_organizations',
    sql`
      create table cimd_grant_organizations (
        tenant_id varchar(21) not null
          references tenants (id) on update cascade on delete cascade,
        grant_id varchar(128) not null,
        grant_model_name varchar(64) not null default 'Grant',
        organization_id varchar(21) not null,
        user_id ${varcharType(grantUserIdLength)} not null,
        constraint cimd_grant_organizations__grant_model_name
          check (grant_model_name = 'Grant'),
        foreign key (tenant_id, grant_model_name, grant_id)
          references oidc_model_instances (tenant_id, model_name, id)
          on update cascade on delete cascade,
        foreign key (tenant_id, organization_id, user_id)
          references organization_user_relations (tenant_id, organization_id, user_id)
          on update cascade on delete cascade,
        primary key (tenant_id, grant_id)
      )
    `
  );

  if (!tables.has('cimd_grant_organizations')) {
    await connection.query(sql`
      create index cimd_grant_organizations__organization_id_user_id
        on cimd_grant_organizations (tenant_id, organization_id, user_id)
    `);
  }

  const trustedDeviceUserIdLength = usersIdLength >= 128 ? 128 : 12;
  const createdTrustedDevices = await createTableIfMissing(
    connection,
    tables,
    'trusted_devices',
    sql`
      create table trusted_devices (
        tenant_id varchar(21) not null
          references tenants (id) on update cascade on delete cascade,
        id varchar(21) not null,
        user_id ${varcharType(trustedDeviceUserIdLength)} not null
          references users (id) on update cascade on delete cascade,
        secret_hash bytea not null,
        user_agent text,
        ip text,
        country varchar(16),
        city text,
        created_at timestamptz not null default(now()),
        last_used_at timestamptz not null default(now()),
        expires_at timestamptz not null,
        primary key (id)
      )
    `
  );

  if (createdTrustedDevices) {
    await connection.query(sql`
      create index trusted_devices__tenant_user_expires_at
        on trusted_devices (tenant_id, user_id, expires_at)
    `);
    await connection.query(sql`
      create index trusted_devices__tenant_expires_at
        on trusted_devices (tenant_id, expires_at)
    `);
  }

  await createTableIfMissing(
    connection,
    tables,
    'cimd_grant_client_snapshots',
    sql`
      create table cimd_grant_client_snapshots (
        tenant_id varchar(21) not null
          references tenants (id) on update cascade on delete cascade,
        grant_id varchar(128) not null,
        grant_model_name varchar(64) not null default 'Grant',
        client_id varchar(2048) not null,
        name varchar(256),
        logo_uri varchar(2048),
        created_at timestamptz not null default(now()),
        primary key (tenant_id, grant_id),
        constraint cimd_grant_client_snapshots__grant_model_name
          check (grant_model_name = 'Grant'),
        foreign key (tenant_id, grant_model_name, grant_id)
          references oidc_model_instances (tenant_id, model_name, id)
          on update cascade on delete cascade
      )
    `
  );
};
