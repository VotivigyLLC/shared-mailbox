export const MAIL_FOLDERS = ['inbox', 'sentitems'] as const;
export type MailFolder = (typeof MAIL_FOLDERS)[number];

export const VISIBILITIES = ['METADATA', 'SUBJECT', 'SHARE_EVERYTHING'] as const;
export type MailboxVisibility = (typeof VISIBILITIES)[number];

export const CONTACT_CREATION_POLICIES = [
  'NONE',
  'SENT',
  'SENT_AND_RECEIVED',
] as const;
export type ContactCreationPolicy = (typeof CONTACT_CREATION_POLICIES)[number];

export const IMPORT_DAYS = [7, 30, 90] as const;
export type ImportDays = (typeof IMPORT_DAYS)[number];

export type MailboxSettings = {
  importSince: string;
  contactCreation: ContactCreationPolicy;
  isPaused: boolean;
};

export type FolderSyncState = {
  cursor: string | null;
  isInitialSyncComplete: boolean;
  leaseExpiresAt: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
  ingestFailures: number;
};

export type MailboxView = {
  id: string;
  connectionId: string;
  address: string;
  displayName: string | null;
  visibility: string;
  contactCreation: ContactCreationPolicy;
  isPaused: boolean;
  isInitialSyncComplete: boolean;
  lastSyncedAt: string | null;
  lastError: string | null;
};

export type MailboxesView = {
  connections: { id: string; handle: string; isAuthFailed: boolean }[];
  mailboxes: MailboxView[];
  hasConnectionsOwnedByOthers: boolean;
};

export type RouteResult =
  | { ok: true; view: MailboxesView }
  | { ok: false; error: string };
