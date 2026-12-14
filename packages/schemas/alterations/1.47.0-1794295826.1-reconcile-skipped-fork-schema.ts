import type { AlterationScript } from '../lib/types/alteration.js';

import { reconcileSkippedForkSchema } from './utils/1794295826-reconcile-skipped-fork-schema.js';

/**
 * Recreate schema skipped when fork `next` alterations moved the recorded timestamp past
 * upstream scripts from 1.41.0 through 1.44.0. Runs immediately before tenant-id widening,
 * which requires those tables, columns, and indexes.
 */
const alteration: AlterationScript = {
  up: async (pool) => {
    await reconcileSkippedForkSchema(pool);
  },
  down: async () => {
    /**
     * Reconciliation only adds objects that the skipped alterations would have created.
     * Dropping them would remove schema that healthy databases already owned before this step.
     */
  },
};

export default alteration;
