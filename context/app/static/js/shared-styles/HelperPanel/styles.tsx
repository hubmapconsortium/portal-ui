import React from 'react';

import { styled } from '@mui/material/styles';
import Button, { ButtonProps } from '@mui/material/Button';

function OutlinedButton(props: ButtonProps) {
  return <Button {...props} variant="outlined" />;
}

export const HelperPanelButton = styled(OutlinedButton)(({ theme }) => ({
  backgroundColor: theme.palette.background.paper,
  borderRadius: theme.spacing(0.5),
  whiteSpace: 'nowrap',
}));
