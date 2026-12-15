import { managementApiHostSuffix } from '../constants/management-api.js';
import { adminTenantId } from '../seeds/tenant.js';

/** Legacy Logto Cloud indicator suffix; kept for recognizing pre-migration resources. */
const legacyManagementApiHostSuffix = 'logto.app';

const escapeHostSuffix = (suffix: string) => suffix.replaceAll('.', String.raw`\.`);

/**
 * The pattern of Management API resource indicators, e.g. `https://default.kumpe.app/api` (or the
 * legacy `https://default.logto.app/api`). It is valid in both JavaScript and PostgreSQL regular
 * expressions.
 *
 * This matches every single-label subdomain. Customer APIs at `https://<app>.kumpe.app/api` collide
 * with it, so pass a tenant id to {@link isManagementApi} when the current tenant is known.
 */
export const managementApiIndicatorPattern = `^https://[^.]+\\.(?:${escapeHostSuffix(
  managementApiHostSuffix
)}|${escapeHostSuffix(legacyManagementApiHostSuffix)})/api$`;

const managementApiIndicatorRegExp = new RegExp(managementApiIndicatorPattern);

const managementApiIndicatorFor = (tenantId: string, hostSuffix: string): string =>
  `https://${tenantId}.${hostSuffix}/api`;

/** Built-in Management API indicators for one tenant, including the legacy Logto host. */
export const getTenantManagementApiIndicators = (tenantId: string): readonly string[] => [
  managementApiIndicatorFor(tenantId, managementApiHostSuffix),
  managementApiIndicatorFor(tenantId, legacyManagementApiHostSuffix),
];

/**
 * Whether `indicator` is a built-in Management API resource.
 *
 * Without `tenantId`, or for the admin tenant, every `https://{tenant}.kumpe.app/api` indicator
 * matches (and the legacy `logto.app` host). The admin tenant stores one Management API resource
 * per customer tenant.
 *
 * For any other tenant, only that tenant's own Management API indicators match. Customer APIs such
 * as `https://app.kumpe.app/api` stay editable.
 */
export const isManagementApi = (indicator: string, tenantId?: string): boolean => {
  if (tenantId === undefined || tenantId === '' || tenantId === adminTenantId) {
    return managementApiIndicatorRegExp.test(indicator);
  }

  return getTenantManagementApiIndicators(tenantId).includes(indicator);
};
