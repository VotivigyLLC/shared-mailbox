import { kv } from 'twenty-sdk/logic-function';

import {
  type FolderSyncState,
  MAIL_FOLDERS,
  type MailboxSettings,
  type MailFolder,
} from 'src/types/mailbox';

const EMPTY_FOLDER_STATE: FolderSyncState = {
  cursor: null,
  isInitialSyncComplete: false,
  leaseExpiresAt: null,
  lastSyncedAt: null,
  lastError: null,
  ingestFailures: 0,
};

const getSettingsKey = (messageChannelId: string) =>
  `settings:${messageChannelId}`;

// Settings and folders have their own keys so a running sync never overwrites a settings change
const getFolderKey = (messageChannelId: string, folder: MailFolder) =>
  `folder:${messageChannelId}:${folder}`;

export const getMailboxSettings = (messageChannelId: string) =>
  kv.get<MailboxSettings>(getSettingsKey(messageChannelId));

export const setMailboxSettings = (
  messageChannelId: string,
  settings: MailboxSettings,
) => kv.set(getSettingsKey(messageChannelId), settings);

export const getFolderState = async (
  messageChannelId: string,
  folder: MailFolder,
): Promise<FolderSyncState> =>
  (await kv.get<FolderSyncState>(getFolderKey(messageChannelId, folder))) ??
  EMPTY_FOLDER_STATE;

export const setFolderState = (
  messageChannelId: string,
  folder: MailFolder,
  state: FolderSyncState,
) => kv.set(getFolderKey(messageChannelId, folder), state);

export const deleteMailboxState = async (
  messageChannelId: string,
): Promise<void> => {
  await Promise.all([
    kv.delete(getSettingsKey(messageChannelId)),
    ...MAIL_FOLDERS.map((folder) =>
      kv.delete(getFolderKey(messageChannelId, folder)),
    ),
  ]);
};
