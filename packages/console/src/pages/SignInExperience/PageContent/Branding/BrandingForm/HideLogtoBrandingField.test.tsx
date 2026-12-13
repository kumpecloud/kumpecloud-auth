import resources from '@logto/phrases';
import { render, screen } from '@testing-library/react';
import i18next from 'i18next';
import type * as React from 'react';
import { FormProvider, useForm } from 'react-hook-form';

import HideLogtoBrandingField from './HideLogtoBrandingField';

jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { isReadOnly: false } }),
}));

jest.mock('@/consts/env', () => ({
  isCloud: false,
  isDevFeaturesEnabled: false,
}));

jest.mock('@/contexts/TenantsProvider', () => {
  const { createContext } = jest.requireActual<typeof React>('react');

  return { TenantsContext: createContext({ currentTenantId: 'default' }) };
});

jest.mock('@/components/FeatureTag', () => ({
  CloudTag: ({ children }: { readonly children: React.ReactNode }) => <span>{children}</span>,
  CombinedAddOnAndFeatureTag: () => null,
}));

jest.mock('@/scss/modal.module.scss', () => ({}));

function Editor() {
  const form = useForm({ defaultValues: { name: 'Original name' } });

  return (
    <FormProvider {...form}>
      <HideLogtoBrandingField variant="oss-upsell" isEnabled={false} />
    </FormProvider>
  );
}

describe('self-hosted branding footer note', () => {
  beforeAll(() => {
    i18next.addResourceBundle(
      'en',
      'translation',
      { admin_console: { sign_in_exp: resources.en.translation.admin_console.sign_in_exp } },
      true
    );
  });

  it('shows the self-hosted footer note', () => {
    render(<Editor />);

    expect(
      screen.getByText('You can hide the sign-in footer on self-hosted instances.')
    ).toBeTruthy();
  });
});
