import { createContext, use } from 'react';

interface ProtocolAPIContextType {
  clientId: string;
  clientAuthToken: string;
}

export const ProtocolAPIContext = createContext<ProtocolAPIContextType | null>(null);

export const useProtocolAPIContext = () => use(ProtocolAPIContext);
