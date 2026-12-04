import React, { createContext, Dispatch, PropsWithChildren, SetStateAction, use, useState } from 'react';

export function createSearchContext() {
  const StateContext = createContext<string | undefined>(undefined);
  const ActionsContext = createContext<Dispatch<SetStateAction<string>> | undefined>(undefined);

  function SearchProvider({ children }: PropsWithChildren) {
    const [search, setSearch] = useState('');

    return (
      <StateContext value={search}>
        <ActionsContext value={setSearch}>{children}</ActionsContext>
      </StateContext>
    );
  }

  function useSearchState() {
    const context = use(StateContext);
    if (context === undefined) {
      throw new Error('useSearchState must be used within a SearchProvider');
    }
    return context;
  }

  function useSearchActions() {
    const context = use(ActionsContext);
    if (context === undefined) {
      throw new Error('useSearchActions must be used within a SearchProvider');
    }
    return context;
  }

  return {
    SearchProvider,
    useSearchState,
    useSearchActions,
  };
}
