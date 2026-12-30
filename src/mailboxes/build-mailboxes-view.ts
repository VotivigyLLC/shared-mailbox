import {
  type AppConnection,
  listConnections,
  listMessageChannels,
} from 'twenty-sdk/logic-function';

import { CONNECTION_PROVIDER_NAME } from 'src/constants/connection-provider-name';
import {
  getFolderState,
  getMailboxSettings,
} from 'src/mailboxes/mailbox-store';
import { MAIL_FOLDERS, type MailboxesView } from 'src/types/mailbox';

// Whoever signed in lends their own Microsoft access, so only they may choose what it reaches
export const listOwnConnections = async (
  userWorkspaceId: string | null,
): Promise<{ own: AppConnection[]; hasOthers: boolean }> => {
  const connections = await listConnections({
    providerName: CONNECTION_PROVIDER_NAME,
  });
  const own = connections.filter(
    (connection) =>
      userWorkspaceId !== null &&
      connection.userWorkspaceId === userWorkspaceId,
  );

  return { own, hasOthers: own.length < connections.length };
};

export const buildMailboxesView = async (
  userWorkspaceId: string | null,
): Promise<MailboxesView> => {
  const { own, hasOthers } = await listOwnConnections(userWorkspaceId);
  const ownIds = new Set(own.map(({ id }) => id));
  const channels = (await listMessageChannels()).filter((channel) =>
    ownIds.has(channel.connectedAccountId),
  );

  const mailboxes = await Promise.all(
    channels.map(async (channel) => {
      const [settings, ...folderStates] = await Promise.all([
        getMailboxSettings(channel.id),
        ...MAIL_FOLDERS.map((folder) => getFolderState(channel.id, folder)),
      ]);
      const syncDates = folderStates.map(({ lastSyncedAt }) => lastSyncedAt);

      return {
        id: channel.id,
        connectionId: channel.connectedAccountId,
        address: channel.handle,
        displayName: channel.displayName,
        visibility: channel.visibility,
        contactCreation: settings?.contactCreation ?? 'NONE',
        isPaused: !channel.isSyncEnabled,
        isInitialSyncComplete: folderStates.every(
          ({ isInitialSyncComplete }) => isInitialSyncComplete,
        ),
        // The oldest folder decides, so a stuck folder is not hidden by a healthy one
        lastSyncedAt: syncDates.includes(null)
          ? null
          : (syncDates.sort()[0] ?? null),
        lastError:
          folderStates.find(({ lastError }) => lastError !== null)?.lastError ??
          null,
      };
    }),
  );

  return {
    connections: own.map(({ id, handle, authFailedAt }) => ({
      id,
      handle,
      isAuthFailed: authFailedAt !== null,
    })),
    mailboxes: mailboxes.sort((first, second) =>
      first.address.localeCompare(second.address),
    ),
    hasConnectionsOwnedByOthers: hasOthers,
  };
};
