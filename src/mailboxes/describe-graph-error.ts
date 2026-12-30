import { GraphError } from 'src/graph/graph-client';

export const describeGraphError = (error: unknown, address: string): string => {
  if (!(error instanceof GraphError)) {
    return error instanceof Error ? error.message : String(error);
  }

  if (error.status === 401) {
    return 'Microsoft rejected the sign-in. Reconnect the Microsoft 365 account.';
  }

  if (error.status === 403) {
    return `The connected Microsoft account does not have Full Access to ${address}.`;
  }

  if (error.status === 404) {
    return `${address} was not found, or it is an alias or group without its own mailbox.`;
  }

  return `Microsoft returned ${error.status}: ${error.message}`;
};
