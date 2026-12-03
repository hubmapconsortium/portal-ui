import React, { PropsWithChildren, useMemo } from 'react';

import { createContext, useRequiredContext } from 'js/helpers/context';

interface RetractedDatasetContextType {
  isRetracted: boolean;
}

// A default value is supplied so that shared detail-page components (sections, accordions) can
// safely read this context on non-retracted pages without a provider — they simply see `false`.
const RetractedDatasetContext = createContext<RetractedDatasetContextType>('RetractedDatasetContext', {
  isRetracted: false,
});

export function useRetractedDatasetContext() {
  return useRequiredContext(RetractedDatasetContext);
}

export function RetractedDatasetProvider({ isRetracted, children }: PropsWithChildren<RetractedDatasetContextType>) {
  const value = useMemo(() => ({ isRetracted }), [isRetracted]);
  return <RetractedDatasetContext value={value}>{children}</RetractedDatasetContext>;
}
