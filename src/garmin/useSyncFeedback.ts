import { useCallback } from 'react';

import { syncFeedback } from '@/domain/garmin/text';
import type { SyncReason } from '@/domain/garmin/types';
import { useToast } from '@/ui/toast/useToast';

import { takeSyncError } from './useGarminState';

type FeedbackOptions = {
  /** The time of the data on the phone ("hoje, 08:31"), for the no-internet notice. */
  since: string | null;
  /** Off where the screen of the key already says a refused key. */
  refusedToo?: boolean;
  /** Said in place of the confirmation when the sync worked (Buscar: still nothing came). */
  okMessage?: string;
};

/** Tells how a sync started by a tap ended, in a toast (mockup 276, option 1). */
export function useSyncFeedback(): (reason: SyncReason | null, options: FeedbackOptions) => void {
  const toast = useToast();
  return useCallback(
    (reason, { since, refusedToo = true, okMessage }) => {
      const feedback = syncFeedback(reason, since, refusedToo);
      if (feedback === null) return;
      if (feedback.kind === 'ok') toast.show({ message: okMessage ?? feedback.message });
      else if (feedback.kind === 'notice') toast.warn({ message: feedback.message });
      else toast.showError(takeSyncError(), feedback.message);
    },
    [toast],
  );
}
