import { createContext, useRequiredContext } from 'js/helpers/context';
import React, { PropsWithChildren, useCallback, useMemo, useState } from 'react';
import { useDetailContext } from '../DetailContext';
import FileBrowserDUA from '../BulkDataTransfer/FileBrowserDUA';
import { useTrackEntityPageEvent } from '../useTrackEntityPageEvent';

// Either a URL to open in a new tab or a function to call when the user agrees to the DUA
// This function needs to be wrapped in an object because passing a raw function was causing
// it to run immediately instead of when the user clicked the agree button.
type OnDUAAgree = string | { handleAgree: () => void };

interface FilesContextType {
  openDUA: (onAgree: OnDUAAgree) => void;
  hasAgreedToDUA: boolean;
}

const FilesContext = createContext<FilesContextType>('FilesContext');

FilesContext.displayName = 'FilesContext';

export { FilesContext };

export const useFilesContext = () => useRequiredContext(FilesContext);

export function FilesContextProvider({ children }: PropsWithChildren) {
  const { mapped_data_access_level } = useDetailContext();

  const trackEntityPageEvent = useTrackEntityPageEvent();

  const localStorageKey = `has_agreed_to_${mapped_data_access_level}_DUA`;
  const [hasAgreedToDUA, setHasAgreedToDUA] = useState<boolean>(Boolean(localStorage.getItem(localStorageKey)));
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [onDUAAgree, setOnDUAAgree] = useState<OnDUAAgree>('');

  const handleDUAAgree = useCallback(() => {
    setHasAgreedToDUA(true);
    localStorage.setItem(localStorageKey, 'true');
    trackEntityPageEvent({ action: 'Agree File DUA', label: localStorageKey });
    setIsDialogOpen(false);

    if (typeof onDUAAgree === 'string') {
      window.open(onDUAAgree, '_blank');
    } else {
      onDUAAgree.handleAgree();
    }
  }, [setHasAgreedToDUA, localStorageKey, setIsDialogOpen, onDUAAgree, trackEntityPageEvent]);

  const handleDUAClose = useCallback(() => {
    setIsDialogOpen(false);
  }, []);

  const openDUA = useCallback(
    (onAgree: OnDUAAgree) => {
      trackEntityPageEvent({ action: 'Open File DUA' });
      setIsDialogOpen(true);
      setOnDUAAgree(onAgree);
    },
    [trackEntityPageEvent],
  );

  const filesContext = useMemo(() => ({ openDUA, hasAgreedToDUA }), [openDUA, hasAgreedToDUA]);

  return (
    <FilesContext value={filesContext}>
      {children}
      <FileBrowserDUA
        isOpen={isDialogOpen}
        handleAgree={handleDUAAgree}
        handleClose={handleDUAClose}
        mapped_data_access_level={mapped_data_access_level}
      />
    </FilesContext>
  );
}
