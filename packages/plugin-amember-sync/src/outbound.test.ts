import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AMemberDataSink } from './sinks/api-sink.js';
import type { AMemberOutboundConfig } from './types.js';

const config: AMemberOutboundConfig = {
  apiUrl: 'https://billing.example.com/amember/api',
  apiKey: 'test-api-key',
  roleOutboundSyncEnabled: false,
};

const sinkMocks = vi.hoisted(() => ({
  findUserByLoginOrEmail: vi.fn(),
  createUser: vi.fn(),
  updateUser: vi.fn(),
  grantLifetimeAccess: vi.fn(),
  revokeProductAccess: vi.fn(),
}));

vi.mock('./sinks/api-sink.js', async (importOriginal) => {
  const original = await importOriginal<typeof import('./sinks/api-sink.js')>();

  return {
    ...original,
    createApiAMemberDataSink: () =>
      ({
        findUserByLoginOrEmail: sinkMocks.findUserByLoginOrEmail,
        createUser: sinkMocks.createUser,
        updateUser: sinkMocks.updateUser,
        grantLifetimeAccess: sinkMocks.grantLifetimeAccess,
        revokeProductAccess: sinkMocks.revokeProductAccess,
      }) satisfies AMemberDataSink,
  };
});

const { pushLogtoUserToAMember, pushLogtoPasswordToAMember } = await import('./outbound.js');

const createUser = () => ({
  id: 'logto-user-1',
  username: 'jane',
  primaryEmail: 'jane@example.com',
  customData: {} as Record<string, unknown>,
  profile: {
    givenName: 'Jane',
    familyName: 'Doe',
    birthdate: '1990-01-01',
    address: {
      streetAddress: '123 Main St',
      locality: 'Springfield',
      region: 'IL',
      postalCode: '62701',
      country: 'US',
    },
  },
});

describe('pushLogtoUserToAMember', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('links to an existing aMember user instead of creating a duplicate', async () => {
    const user = createUser();
    sinkMocks.findUserByLoginOrEmail.mockResolvedValue(88);
    const updateUserCustomData = vi.fn().mockResolvedValue(undefined);

    await pushLogtoUserToAMember({
      config,
      context: { updateUserCustomData },
      logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      user,
      plainPassword: 'secret',
    });

    expect(sinkMocks.createUser).not.toHaveBeenCalled();
    expect(sinkMocks.updateUser).toHaveBeenCalledWith(
      88,
      expect.objectContaining({
        email: 'jane@example.com',
        pass: 'secret',
      })
    );
    expect(updateUserCustomData).toHaveBeenCalledWith(
      user.id,
      expect.objectContaining({
        amember: expect.objectContaining({ userId: 88 }),
      })
    );
  });

  it('pushes profile updates for a linked user', async () => {
    const user = {
      ...createUser(),
      customData: {
        amember: { userId: 88, lastOutboundPushAt: Date.now() - 180_000 },
      },
    };
    const updateUserCustomData = vi.fn().mockResolvedValue(undefined);

    await pushLogtoUserToAMember({
      config,
      context: { updateUserCustomData },
      logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      user,
    });

    expect(sinkMocks.createUser).not.toHaveBeenCalled();
    expect(sinkMocks.findUserByLoginOrEmail).not.toHaveBeenCalled();
    expect(sinkMocks.updateUser).toHaveBeenCalledWith(
      88,
      expect.objectContaining({ email: 'jane@example.com' })
    );
  });

  it('deduplicates concurrent provisioning for the same Logto user', async () => {
    const user = createUser();
    let resolveCreate!: (value: number) => void;
    const createDeferred = new Promise<number>((resolve) => {
      resolveCreate = resolve;
    });

    sinkMocks.findUserByLoginOrEmail.mockResolvedValue(undefined);
    sinkMocks.createUser.mockReturnValue(createDeferred);
    const updateUserCustomData = vi.fn().mockResolvedValue(undefined);

    const context = {
      config,
      context: { updateUserCustomData },
      logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      user,
      plainPassword: 'secret',
    };

    const first = pushLogtoUserToAMember(context);
    const second = pushLogtoUserToAMember(context);

    resolveCreate(99);

    await expect(Promise.all([first, second])).resolves.toEqual([undefined, undefined]);
    expect(sinkMocks.createUser).toHaveBeenCalledTimes(1);
  });
});

describe('pushLogtoPasswordToAMember', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('updates password on a linked user without creating a duplicate', async () => {
    const user = {
      ...createUser(),
      customData: {
        amember: { userId: 88, lastOutboundPushAt: Date.now() - 180_000 },
      },
    };
    const updateUserCustomData = vi.fn().mockResolvedValue(undefined);

    await pushLogtoPasswordToAMember({
      config,
      context: { updateUserCustomData },
      logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      user,
      plainPassword: 'secret',
    });

    expect(sinkMocks.createUser).not.toHaveBeenCalled();
    expect(sinkMocks.findUserByLoginOrEmail).not.toHaveBeenCalled();
    expect(sinkMocks.updateUser).toHaveBeenCalledWith(88, { pass: 'secret' });
  });

  it('skips when the user was recently provisioned', async () => {
    const user = {
      ...createUser(),
      customData: {
        amember: { userId: 88, lastOutboundPushAt: Date.now() - 1_000 },
      },
    };
    const updateUserCustomData = vi.fn().mockResolvedValue(undefined);

    await pushLogtoPasswordToAMember({
      config,
      context: { updateUserCustomData },
      logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      user,
      plainPassword: 'secret',
    });

    expect(sinkMocks.updateUser).not.toHaveBeenCalled();
    expect(sinkMocks.createUser).not.toHaveBeenCalled();
  });

  it('does not create a user when no aMember link exists', async () => {
    const user = createUser();
    sinkMocks.findUserByLoginOrEmail.mockResolvedValue(undefined);
    const updateUserCustomData = vi.fn().mockResolvedValue(undefined);

    await pushLogtoPasswordToAMember({
      config,
      context: { updateUserCustomData },
      logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      user,
      plainPassword: 'secret',
    });

    expect(sinkMocks.createUser).not.toHaveBeenCalled();
    expect(sinkMocks.updateUser).not.toHaveBeenCalled();
  });
});
