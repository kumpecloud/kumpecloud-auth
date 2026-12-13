import { managementApiHostSuffix } from '../constants/management-api.js';

/** Legacy Logto Cloud indicator suffix; kept for recognizing pre-migration resources. */
const legacyManagementApiHostSuffix = 'logto.app';

const escapeHostSuffix = (suffix: string) => suffix.replaceAll('.', String.raw`\.`);

/**
 * The pattern of Management API resource indicators, e.g. `https://default.kumpe.app/api` (or the
 * legacy `https://default.logto.app/api`). It is valid in both JavaScript and PostgreSQL regular
 * expressions.
 */
export const managementApiIndicatorPattern = `^https://[^.]+\\.(?:${escapeHostSuffix(
  managementApiHostSuffix
)}|${escapeHostSuffix(legacyManagementApiHostSuffix)})/api$`;

const managementApiIndicatorRegExp = new RegExp(managementApiIndicatorPattern);

export const isManagementApi = (indicator: string) => managementApiIndicatorRegExp.test(indicator);
