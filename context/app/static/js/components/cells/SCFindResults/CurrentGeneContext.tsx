import { use } from 'react';
import { createContext, useRequiredContext } from 'js/helpers/context';

type CurrentGeneContextType = string;

const CurrentGeneContext = createContext<CurrentGeneContextType>('CurrentGeneContext');

export const CurrentGeneContextProvider = CurrentGeneContext.Provider;

export const useCurrentGeneContext = () => useRequiredContext(CurrentGeneContext);

export const useOptionalGeneContext = () => {
  return use(CurrentGeneContext);
};
