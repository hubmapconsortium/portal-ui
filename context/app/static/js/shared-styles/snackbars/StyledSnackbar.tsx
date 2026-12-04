import React from 'react';
import Snackbar from '@mui/material/Snackbar';
import MuiAlert, { AlertProps } from '@mui/material/Alert';
import { useShallow } from 'zustand/react/shallow';
import { useSnackbarStore } from './store';

function Alert(props: AlertProps) {
  return <MuiAlert elevation={6} variant="filled" {...props} />;
}

export default function StyledSnackbar() {
  const { message, snackbarOpen, closeSnackbar } = useSnackbarStore(
    useShallow((state) => ({
      message: state.message,
      snackbarOpen: state.snackbarOpen,
      closeSnackbar: state.closeSnackbar,
    })),
  );

  const handleClose = (event?: React.SyntheticEvent | Event | null, reason?: string) => {
    if (reason === 'clickaway') {
      return;
    }

    closeSnackbar();
  };

  if (!message) return null;

  const { severity, message: children, key } = message;

  return (
    <Snackbar open={snackbarOpen} autoHideDuration={6000} onClose={handleClose} key={key}>
      <Alert icon={false} onClose={handleClose} severity={severity} sx={{ width: '100%' }}>
        {children}
      </Alert>
    </Snackbar>
  );
}
