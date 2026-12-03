import React, { createContext, use, PropsWithChildren } from 'react';
import { WorkspacesEventCategories } from 'js/components/workspaces/types';

interface WorkspacesEventContextProps {
  currentEventCategory: WorkspacesEventCategories;
  currentWorkspaceItemId?: number;
  currentWorkspaceItemName?: string;
}

export const WorkspacesEventContext = createContext<WorkspacesEventContextProps | null>(null);

export const useWorkspacesEventContext = () => {
  const context = use(WorkspacesEventContext);
  if (!context) {
    throw new Error('Missing WorkspacesEventContextProvider');
  }
  return context;
};

export function WorkspacesEventContextProvider({ children, ...props }: PropsWithChildren<WorkspacesEventContextProps>) {
  return <WorkspacesEventContext value={props}>{children}</WorkspacesEventContext>;
}
