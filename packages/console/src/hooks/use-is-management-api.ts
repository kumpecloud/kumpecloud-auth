import { isManagementApi } from '@logto/schemas';
import { useCallback, useContext } from 'react';

import { TenantsContext } from '@/contexts/TenantsProvider';

/**
 * Whether an API indicator is the current tenant's built-in Management API.
 *
 * Customer APIs hosted at `https://<app>.kumpe.app/api` are not the Management API.
 * Outside a tenant context, falls back to the broad indicator pattern.
 */
export const useIsManagementApi = () => {
  const { currentTenantId } = useContext(TenantsContext);

  return useCallback(
    (indicator: string) => isManagementApi(indicator, currentTenantId || undefined),
    [currentTenantId]
  );
};
