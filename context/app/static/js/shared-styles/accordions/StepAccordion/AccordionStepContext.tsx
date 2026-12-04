import { createContext, useRequiredContext } from 'js/helpers/context';
import React, { useCallback, PropsWithChildren, useMemo, ReactElement } from 'react';
import { useAccordionStepsStore } from '../AccordionSteps/store';

interface AccordionStepContextType {
  completeStep: (text: string | ReactElement<unknown>) => void;
}

const AccordionStepContext = createContext<AccordionStepContextType>('Accordion Step Context');
export const useAccordionStep = () => useRequiredContext(AccordionStepContext);

interface AccordionStepProviderProps extends PropsWithChildren {
  index: number;
}

export default function AccordionStepProvider({ children, index }: AccordionStepProviderProps) {
  const { completeStep } = useAccordionStepsStore();

  const handleCompleteStep = useCallback(
    (text: string | ReactElement<unknown>) => {
      completeStep(index, text);
    },
    [completeStep, index],
  );

  const value = useMemo(
    () => ({
      completeStep: handleCompleteStep,
    }),
    [handleCompleteStep],
  );

  return <AccordionStepContext value={value}>{children}</AccordionStepContext>;
}
