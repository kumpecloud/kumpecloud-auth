import resources from '@logto/phrases';
import { render, screen } from '@testing-library/react';
import i18next from 'i18next';
import type * as React from 'react';
import { MemoryRouter } from 'react-router-dom';

import { resetMockEnv, type EnvTestUtils } from '@/test-utils/env';

import SamlAppLimitBanner from '.';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);

jest.mock('@/contexts/TenantsProvider', () => {
  const { createContext } = jest.requireActual<typeof React>('react');

  return { TenantsContext: createContext({ currentTenantId: 'default' }) };
});

describe('SamlAppLimitBanner', () => {
  beforeAll(() => {
    i18next.addResourceBundle('en', 'translation', resources.en.translation, true, true);
  });

  beforeEach(resetMockEnv);

  it.each([
    { variant: 'inline', entry: 'saml_app_applications_limit_notice' },
    { variant: 'footer', entry: 'saml_app_create_modal_limit_banner' },
  ] as const)('describes unlimited SAML applications in the $variant quota explanation', ({
    variant,
    entry,
  }) => {
    const { rerender } = render(
      <MemoryRouter>
        <SamlAppLimitBanner variant={variant} limit={7} />
      </MemoryRouter>
    );

    expect(screen.getByText('Your instance supports unlimited SAML applications.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'self-hosted plans' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Try Logto Cloud now' }).getAttribute('href')).toBe(
      `https://cloud.logto.io/?utm_source=logto_oss&utm_medium=console&utm_campaign=cloud_upsell&utm_content=${entry}`
    );

    rerender(
      <MemoryRouter>
        <SamlAppLimitBanner variant={variant} limit={11} />
      </MemoryRouter>
    );

    expect(screen.getByText('Your instance supports unlimited SAML applications.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'self-hosted plans' })).toBeNull();
  });
});
