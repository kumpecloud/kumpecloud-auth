import {
  adminTenantId,
  getTenantManagementApiIndicators,
  managementApiIndicatorPattern,
} from '@logto/schemas';
import { sql, type SqlSqlToken, type SqlToken } from '@silverhand/slonik';

const exactIndicatorList = (tenantId: string): ReturnType<typeof sql.join> =>
  sql.join([...getTenantManagementApiIndicators(tenantId)], sql`, `);

const isBroadManagementApiMatch = (tenantId: string | undefined): tenantId is '' | undefined =>
  tenantId === undefined || tenantId === '';

/** SQL predicate that is true when the indicator column is a built-in Management API. */
export const sqlMatchesManagementApiIndicator = (
  indicator: Readonly<SqlToken>,
  tenantId?: string
): SqlSqlToken => {
  if (isBroadManagementApiMatch(tenantId) || tenantId === adminTenantId) {
    return sql`${indicator} ~ ${managementApiIndicatorPattern}`;
  }

  return sql`${indicator} in (${exactIndicatorList(tenantId)})`;
};

/** SQL predicate that is true when the indicator column is not a built-in Management API. */
export const sqlExcludesManagementApiIndicator = (
  indicator: Readonly<SqlToken>,
  tenantId?: string
): SqlSqlToken => {
  if (isBroadManagementApiMatch(tenantId) || tenantId === adminTenantId) {
    return sql`${indicator} !~ ${managementApiIndicatorPattern}`;
  }

  return sql`${indicator} not in (${exactIndicatorList(tenantId)})`;
};
