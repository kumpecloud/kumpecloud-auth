import RequestError from '#src/errors/RequestError/index.js';
import type Queries from '#src/tenants/Queries.js';

/**
 * Load whether Gravatar avatars are enabled for the current tenant.
 * Missing account center settings leave Gravatar disabled so unrelated requests can continue.
 */
export const getGravatarEnabled = async (
  accountCenters: Queries['accountCenters']
): Promise<boolean> => {
  try {
    const { gravatarEnabled } = await accountCenters.findDefaultAccountCenter();

    return gravatarEnabled;
  } catch (error: unknown) {
    if (error instanceof RequestError && error.code === 'entity.not_exists_with_id') {
      return false;
    }

    throw error;
  }
};
