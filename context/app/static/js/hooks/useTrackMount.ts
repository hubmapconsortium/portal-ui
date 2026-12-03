import { useEffect, useRef } from 'react';

import { trackEvent } from 'js/helpers/trackers';

/**
 * Executes a single tracking event on mount with the given category and action.
 * @param category
 * @param action
 */
export default function useTrackMount(category: string, action: string, label = '') {
  // Track the mount event once per page
  const hasTrackedMountRef = useRef(false);

  useEffect(() => {
    if (!hasTrackedMountRef.current) {
      hasTrackedMountRef.current = true;
      trackEvent({
        category,
        action,
        label,
      });
    }
  }, [action, category, label]);
}
