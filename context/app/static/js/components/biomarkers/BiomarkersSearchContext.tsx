import React, { Dispatch, PropsWithChildren, useMemo, useState } from 'react';
import { createContext, useRequiredContext } from 'js/helpers/context';

interface BiomarkersSearchStateContext {
  search: string;
}

interface BiomarkersSearchActionsContext {
  setSearch: Dispatch<React.SetStateAction<string>>;
}

const BiomarkersSearchStateContext = createContext<BiomarkersSearchStateContext>('BiomarkersSearchContext');
const BiomarkersSearchActionsContext = createContext<BiomarkersSearchActionsContext>('BiomarkersSearchActionsContext');

function BiomarkersSearchProvider({ children }: PropsWithChildren) {
  const [search, setSearch] = useState('');

  const searchState = useMemo(
    () => ({
      search,
    }),
    [search],
  );

  const searchActions = useMemo(
    () => ({
      setSearch,
    }),
    [],
  );

  return (
    <BiomarkersSearchStateContext value={searchState}>
      <BiomarkersSearchActionsContext value={searchActions}>{children}</BiomarkersSearchActionsContext>
    </BiomarkersSearchStateContext>
  );
}

function useBiomarkersSearchState() {
  return useRequiredContext(BiomarkersSearchStateContext);
}

function useBiomarkersSearchActions() {
  return useRequiredContext(BiomarkersSearchActionsContext);
}

export default BiomarkersSearchProvider;
export { useBiomarkersSearchState, useBiomarkersSearchActions };
