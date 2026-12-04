import React, { PropsWithChildren, useState } from 'react';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import ExpandMore from '@mui/icons-material/ExpandMore';
import Typography, { TypographyProps } from '@mui/material/Typography';
import Box from '@mui/material/Box';
import { SvgIconComponent } from '@mui/icons-material';
import { useEventCallback } from '@mui/material/utils';
import Stack from '@mui/material/Stack';

import UnpublishedRounded from '@mui/icons-material/UnpublishedRounded';

import { SecondaryBackgroundTooltip } from 'js/shared-styles/tooltips';
import { StyledInfoIcon } from 'js/shared-styles/sections/LabelledSectionText/style';
import { sectionIconMap, sectionImageIconMap } from 'js/shared-styles/icons/sectionIconMap';
import ExternalImageIcon from 'js/shared-styles/icons/ExternalImageIcon';
import { EventInfo } from 'js/components/types';
import { trackEvent } from 'js/helpers/trackers';
import { useRetractedDatasetContext } from 'js/components/detailPage/RetractedDatasetContext';

import DetailPageSection from './DetailPageSection';
import { DetailPageSectionAccordion, StyledExternalImageIconContainer, StyledSvgIcon } from './style';

export interface CollapsibleDetailPageSectionProps extends PropsWithChildren<React.HTMLAttributes<HTMLDivElement>> {
  title: string;
  icon?: SvgIconComponent;
  action?: React.ReactNode;
  variant?: TypographyProps['variant'];
  component?: TypographyProps['component'];
  iconTooltipText?: string;
  trackingInfo?: EventInfo;
  buttons?: React.ReactNode;
}

interface IconDisplayProps {
  icon?: SvgIconComponent;
  id: string;
  isRetracted?: boolean;
}

function IconDisplay({ icon: IconOverride, id, isRetracted }: IconDisplayProps) {
  // On retracted datasets, every section icon is replaced with the retracted status icon.
  if (isRetracted) {
    return <StyledSvgIcon as={UnpublishedRounded} fontSize="medium" sx={{ color: 'retracted.main' }} />;
  }
  if (Boolean(IconOverride) || sectionIconMap[id]) {
    return <StyledSvgIcon as={IconOverride ?? sectionIconMap[id]} fontSize="medium" color="primary" />;
  }
  const externalImageKey = sectionImageIconMap[id];
  if (externalImageKey) {
    return (
      <StyledExternalImageIconContainer>
        <ExternalImageIcon icon={externalImageKey} />
      </StyledExternalImageIconContainer>
    );
  }
  return null;
}

export default function CollapsibleDetailPageSection({
  title,
  icon,
  children,
  variant = 'h4',
  component = 'h2',
  action,
  iconTooltipText,
  trackingInfo,
  buttons,
  ...rest
}: CollapsibleDetailPageSectionProps) {
  const { isRetracted } = useRetractedDatasetContext();
  // On retracted datasets, collapse every section by default except the processed data section.
  const initiallyExpanded = isRetracted ? rest.id === 'processed-data' : true;
  // Handle expanded state manually in order to track the event
  const [expanded, setExpanded] = useState(initiallyExpanded);

  const handleAccordionToggle = useEventCallback(() => {
    const newExpandedState = !expanded;
    setExpanded(newExpandedState);

    if (trackingInfo) {
      trackEvent({
        action: `${newExpandedState ? 'Expand' : 'Collapse'} Section`,
        label: title,
        ...trackingInfo,
      });
    }
  });

  return (
    <DetailPageSection {...rest}>
      <DetailPageSectionAccordion
        expanded={expanded}
        onChange={handleAccordionToggle}
        disableGutters
        variant="unstyled"
      >
        {/*
          `buttons` renders real buttons inside the summary. AccordionSummary is a ButtonBase,
          which defaults to a native <button>, so that nests a button inside a button -- invalid
          HTML, and MUI v9 now reports it. Rendering the summary as a div makes ButtonBase treat
          it as non-native and add role="button", tabIndex and Enter/Space handling itself, so
          the summary stays keyboard-operable.
        */}
        <AccordionSummary expandIcon={<ExpandMore />} component="div">
          <Stack direction="row" sx={{ alignItems: 'center', flexGrow: 1 }}>
            <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
              <IconDisplay icon={icon} id={rest.id!} isRetracted={isRetracted} />
              <Typography variant={variant} component={component}>
                {title}
              </Typography>
              {iconTooltipText && (
                <SecondaryBackgroundTooltip title={iconTooltipText}>
                  <StyledInfoIcon color="primary" />
                </SecondaryBackgroundTooltip>
              )}
            </Stack>
            <Box sx={{ marginLeft: 'auto' }}>{buttons}</Box>
          </Stack>
        </AccordionSummary>
        <AccordionDetails sx={{ padding: 0 }}>
          {!!action && (
            <Box
              onClick={(e) => {
                // Prevent the accordion from expanding/collapsing when the action is clicked
                e.stopPropagation();
              }}
              className="accordion-section-action"
              sx={{
                ml: 'auto',
                position: 'absolute',
                right: 0,
                top: 7,
              }}
            >
              {action}
            </Box>
          )}
          {children}
        </AccordionDetails>
      </DetailPageSectionAccordion>
    </DetailPageSection>
  );
}
