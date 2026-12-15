import type { ScopeResponse } from '@logto/schemas';
import { useContext } from 'react';

import { TenantsContext } from '@/contexts/TenantsProvider';
import Checkbox from '@/ds-components/Checkbox';
import { Tooltip } from '@/ds-components/Tip';
import { onKeyDownHandler } from '@/utils/a11y';

import { getManagementApiScopeDescription } from '../../utils';

import styles from './index.module.scss';

type Props = {
  readonly scope: ScopeResponse;
  readonly isSelected: boolean;
  readonly onSelect: (scope: ScopeResponse) => void;
};

function SourceScopeItem({ scope, scope: { name }, isSelected, onSelect }: Props) {
  const { currentTenantId } = useContext(TenantsContext);
  const managementApiDescription = getManagementApiScopeDescription(
    scope,
    currentTenantId || undefined
  );

  const itemContent = (
    <div className={styles.content}>
      <Checkbox
        checked={isSelected}
        onChange={() => {
          onSelect(scope);
        }}
      />
      <div
        className={styles.name}
        role="button"
        tabIndex={0}
        title={managementApiDescription ? undefined : name}
        onKeyDown={onKeyDownHandler(() => {
          onSelect(scope);
        })}
        onClick={() => {
          onSelect(scope);
        }}
      >
        {name}
      </div>
    </div>
  );

  return (
    <div className={styles.sourceScopeItem}>
      {managementApiDescription ? (
        <Tooltip content={managementApiDescription} anchorClassName={styles.tooltipAnchor}>
          {itemContent}
        </Tooltip>
      ) : (
        itemContent
      )}
    </div>
  );
}

export default SourceScopeItem;
