import RequestError from '#src/errors/RequestError/index.js';

import { getGravatarEnabled } from './gravatar-settings.js';

const { jest } = import.meta;

describe('getGravatarEnabled', () => {
  it('returns the stored account center setting', async () => {
    const findDefaultAccountCenter = jest.fn(async () => ({ gravatarEnabled: true }));

    await expect(getGravatarEnabled({ findDefaultAccountCenter } as never)).resolves.toBe(true);
  });

  it('returns false when the account center row is missing', async () => {
    const findDefaultAccountCenter = jest.fn(async () => {
      throw new RequestError({
        code: 'entity.not_exists_with_id',
        status: 404,
        name: 'account_centers',
        id: 'default',
      });
    });

    await expect(getGravatarEnabled({ findDefaultAccountCenter } as never)).resolves.toBe(false);
  });
});
