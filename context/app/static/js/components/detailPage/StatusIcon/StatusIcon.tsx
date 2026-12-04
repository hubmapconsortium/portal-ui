import React from 'react';
import { SvgIconProps } from '@mui/material/SvgIcon';
import { SecondaryBackgroundTooltip } from 'js/shared-styles/tooltips';
import Box from '@mui/material/Box';
import ColoredStatusIcon from './ColoredStatusIcon';

function getColor(status: string) {
  if (['NEW', 'REOPENED', 'QA', 'APPROVAL', 'LOCKED', 'PROCESSING', 'HOLD', 'SUBMITTED'].includes(status)) {
    return 'info';
  }

  if (['INVALID', 'ERROR'].includes(status)) {
    return 'error';
  }

  if (['UNPUBLISHED', 'DEPRECATED'].includes(status)) {
    return 'warning';
  }

  if (status === 'RETRACTED') {
    return 'retracted';
  }

  if (status === 'PUBLISHED') {
    return 'success';
  }

  console.warn('Invalid status', status);
  return 'error';
}

interface StatusIconProps extends SvgIconProps {
  status: string;
  noColor?: boolean;
  tooltip?: boolean;
}

function StatusIcon({ status: irregularCaseStatus, noColor, tooltip, ...props }: StatusIconProps) {
  const status = irregularCaseStatus.toUpperCase();
  const color = getColor(status);

  const content = <ColoredStatusIcon status={color} noColor={noColor} data-testid="status-svg-icon" {...props} />;

  if (tooltip) {
    return (
      <SecondaryBackgroundTooltip title={irregularCaseStatus} role="status">
        {/* The wrapper is required for the tooltip to work */}
        <Box
          sx={{
            display: 'flex',
          }}
        >
          {content}
        </Box>
      </SecondaryBackgroundTooltip>
    );
  }

  return content;
}

export default StatusIcon;
