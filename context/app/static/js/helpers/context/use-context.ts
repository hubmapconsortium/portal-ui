import React, { use } from 'react';

/**
 * Type-safe version of React's `use(context)` that throws if the context is undefined.
 * @param context The react context to use
 * @returns The value of the context
 * @throws If the context is undefined
 */
export function useRequiredContext<T>(context: React.Context<T>): NonNullable<T>;
export function useRequiredContext<T>(context: React.Context<T | undefined>): T {
  const contextValue = use(context);
  if (contextValue === undefined) {
    throw new Error(
      `useRequiredContext must be inside a Provider with a value${
        context.displayName && `, missing provider for ${context.displayName}`
      }`,
    );
  }
  return contextValue;
}
