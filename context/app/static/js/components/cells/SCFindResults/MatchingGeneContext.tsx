import { createContext, useRequiredContext } from 'js/helpers/context';

type MatchingGeneContextType = Record<string, Set<string>>;

const MatchingGeneContext = createContext<MatchingGeneContextType>('MatchingGeneContext');

export const MatchingGeneContextProvider = MatchingGeneContext.Provider;

export const useMatchingGeneContext = () => useRequiredContext(MatchingGeneContext);
