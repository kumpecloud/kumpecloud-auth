import { render, screen } from '@testing-library/react';

import { mockEnv, resetMockEnv, type EnvTestUtils } from '@/test-utils/env';

import OidcEndpoints from '.';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/DomainSelector', () => ({
  __esModule: true,
  default: () => <div data-testid="domain-selector" />,
}));
jest.mock('@/ds-components/Button', () => ({
  __esModule: true,
  default: () => <button type="button">toggle</button>,
}));
jest.mock('@/ds-components/CopyToClipboard', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/ds-components/FormField', () => ({
  __esModule: true,
  default: ({ children }: { readonly children?: unknown }) => <>{children}</>,
}));
jest.mock('@/ds-components/TextLink', () => ({
  __esModule: true,
  default: ({ children }: { readonly children?: unknown }) => <>{children}</>,
}));
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@/hooks/use-domain-selection', () => ({
  __esModule: true,
  default: () => [undefined, jest.fn()] as const,
}));
jest.mock('@/hooks/use-documentation-url', () => ({
  __esModule: true,
  default: () => ({ getDocumentationUrl: (path: string) => path }),
}));
jest.mock('@/contexts/AppDataProvider', () => {
  const react = jest.requireActual<{ createContext: typeof import('react').createContext }>('react');

  return {
    AppDataContext: react.createContext({
      tenantEndpoint: new URL('https://auth.example.com'),
    }),
  };
});

const oidcConfig = {
  authorization_endpoint: 'https://auth.example.com/oidc/auth',
  token_endpoint: 'https://auth.example.com/oidc/token',
  userinfo_endpoint: 'https://auth.example.com/oidc/me',
};

describe('OidcEndpoints', () => {
  beforeEach(() => {
    resetMockEnv();
  });

  it('shows the domain selector on self-hosted (non-cloud) installs', () => {
    mockEnv({ isCloud: false });

    render(<OidcEndpoints oidcConfig={oidcConfig} />);

    expect(screen.getByTestId('domain-selector')).toBeTruthy();
  });
});
