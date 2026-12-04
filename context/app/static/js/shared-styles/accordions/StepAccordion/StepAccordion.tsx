import React, { useCallback } from 'react';

import { useAccordionStepsStore } from 'js/shared-styles/accordions/AccordionSteps/store';
import IndependentStepAccordion from './IndependentStepAccordion';

interface StepAccordionProps {
  index: number;
  summaryHeading: string | React.ReactElement<unknown>;
  content?: React.ReactElement<unknown>;
  id: string;
  ref?: React.Ref<HTMLDivElement>;
}

function StepAccordion({ index, ...props }: StepAccordionProps) {
  const { expandStep, openStepIndex, completedStepsText } = useAccordionStepsStore();

  const onChange = useCallback(() => {
    expandStep(index);
  }, [expandStep, index]);

  const isExpanded = openStepIndex === index;

  // The accordion should be disabled if the previous step has not been completed.
  const disabled = index > Object.keys(completedStepsText).length;

  return (
    <IndependentStepAccordion
      {...props}
      index={index}
      onChange={onChange}
      isExpanded={isExpanded}
      disabled={disabled}
      noProvider={false}
      completedStepText={completedStepsText[index] || ''}
    />
  );
}

export default StepAccordion;
