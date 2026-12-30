export const getMailboxPath = (address: string): string =>
  `/users/${encodeURIComponent(address)}`;
