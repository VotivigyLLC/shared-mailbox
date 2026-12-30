import {
  type AppMessageChannel,
  getConnection,
  listMessageChannels,
  reportConnectionAuthFailure,
} from 'twenty-sdk/logic-function';

import {
  createGraphClient,
  type GraphClient,
  GraphError,
} from 'src/graph/graph-client';
import { describeGraphError } from 'src/mailboxes/describe-graph-error';
import {
  getFolderState,
  getMailboxSettings,
  setFolderState,
} from 'src/mailboxes/mailbox-store';
import { createMissingPeople } from 'src/sync/create-missing-people';
import { fetchDeltaPage, fetchMessages } from 'src/sync/fetch-messages';
import { importAttachments } from 'src/sync/import-attachments';
import { IngestFailedError, ingestPage } from 'src/sync/ingest-page';
import { selectContactCandidates } from 'src/sync/select-contact-candidates';
import { toIngestMessage } from 'src/sync/to-ingest-message';
import {
  type FolderSyncState,
  type MailboxSettings,
  type MailFolder,
} from 'src/types/mailbox';

export const SYNC_TIMEOUT_SECONDS = 300;
const SYNC_BUDGET_MILLISECONDS = 200_000;
const INGEST_FAILURES_BEFORE_SKIPPING = 5;

export type SyncFolderStatus =
  | 'SKIPPED'
  | 'COMPLETE'
  | 'CONTINUES'
  | 'THROTTLED';

const importPage = async ({
  graph,
  channel,
  folder,
  settings,
  connectionHandle,
  messageIds,
  canSkipRejected,
  deadline,
}: {
  graph: GraphClient;
  channel: AppMessageChannel;
  folder: MailFolder;
  settings: MailboxSettings;
  connectionHandle: string;
  messageIds: string[];
  canSkipRejected: boolean;
  deadline: number;
}): Promise<{ isComplete: boolean }> => {
  const graphMessages = await fetchMessages({
    graph,
    mailboxAddress: channel.handle,
    messageIds,
  });
  const messages = graphMessages.flatMap((message) => {
    const ingestMessage = toIngestMessage({
      message,
      folder,
      mailboxAddress: channel.handle,
    });

    return ingestMessage === null ? [] : [ingestMessage];
  });

  const ingestedMessages = await ingestPage({
    messageChannelId: channel.id,
    messages,
    canSkipRejected,
  });

  await createMissingPeople(
    selectContactCandidates({
      messages,
      policy: settings.contactCreation,
      mailboxAddress: channel.handle,
      internalAddresses: [channel.handle, connectionHandle],
    }),
  );

  return importAttachments({
    graph,
    mailboxAddress: channel.handle,
    messageChannelId: channel.id,
    messages,
    ingestedMessages,
    messageIdsWithAttachments: new Set(
      graphMessages
        .filter(({ hasAttachments }) => hasAttachments)
        .map(({ id }) => id),
    ),
    deadline,
  });
};

export const syncFolder = async ({
  messageChannelId,
  folder,
}: {
  messageChannelId: string;
  folder: MailFolder;
}): Promise<{ status: SyncFolderStatus }> => {
  const channel = (await listMessageChannels()).find(
    ({ id }) => id === messageChannelId,
  );
  const settings = await getMailboxSettings(messageChannelId);

  if (channel === undefined || !channel.isSyncEnabled || settings === null) {
    return { status: 'SKIPPED' };
  }

  const startedAt = Date.now();
  const deadline = startedAt + SYNC_BUDGET_MILLISECONDS;
  let state = await getFolderState(messageChannelId, folder);

  if (
    state.leaseExpiresAt !== null &&
    Date.parse(state.leaseExpiresAt) > startedAt
  ) {
    return { status: 'SKIPPED' };
  }

  const save = async (changes: Partial<FolderSyncState>) => {
    state = { ...state, ...changes };
    await setFolderState(messageChannelId, folder, state);
  };

  await save({
    leaseExpiresAt: new Date(
      startedAt + SYNC_TIMEOUT_SECONDS * 1000,
    ).toISOString(),
  });

  try {
    const connection = await getConnection(channel.connectedAccountId);
    const graph = createGraphClient(connection.accessToken ?? '');
    let hasRestarted = false;

    while (Date.now() < deadline) {
      let page;

      try {
        page = await fetchDeltaPage({
          graph,
          mailboxAddress: channel.handle,
          folder,
          importSince: settings.importSince,
          cursor: state.cursor,
        });
      } catch (error) {
        if (
          error instanceof GraphError &&
          error.isSyncStateExpired &&
          !hasRestarted
        ) {
          // Messages already imported are ignored by Twenty, so starting over is safe
          hasRestarted = true;
          await save({ cursor: null });
          continue;
        }

        throw error;
      }

      const messageIds = [
        ...new Set(
          page.value
            .filter((entry) => entry['@removed'] === undefined)
            .map(({ id }) => id),
        ),
      ];
      const { isComplete } = await importPage({
        graph,
        channel,
        folder,
        settings,
        connectionHandle: connection.handle.toLowerCase(),
        messageIds,
        canSkipRejected: state.ingestFailures >= INGEST_FAILURES_BEFORE_SKIPPING,
        deadline,
      });

      if (!isComplete) {
        break;
      }

      const deltaLink = page['@odata.deltaLink'];
      const cursor = deltaLink ?? page['@odata.nextLink'];

      if (cursor === undefined) {
        throw new Error('Microsoft returned a page without a sync position');
      }

      if (deltaLink !== undefined) {
        await save({
          cursor,
          isInitialSyncComplete: true,
          lastSyncedAt: new Date().toISOString(),
          lastError: null,
          ingestFailures: 0,
          leaseExpiresAt: null,
        });

        return { status: 'COMPLETE' };
      }

      await save({ cursor, ingestFailures: 0 });
    }

    await save({ leaseExpiresAt: null, lastError: null });

    return { status: 'CONTINUES' };
  } catch (error) {
    if (error instanceof GraphError && error.isTransient) {
      await save({ leaseExpiresAt: null });

      return { status: 'THROTTLED' };
    }

    await save({
      leaseExpiresAt: null,
      lastError: describeGraphError(error, channel.handle),
      ingestFailures:
        state.ingestFailures + (error instanceof IngestFailedError ? 1 : 0),
    });

    if (error instanceof GraphError && error.status === 401) {
      await reportConnectionAuthFailure({
        connectionId: channel.connectedAccountId,
        reason: 'Microsoft rejected the access token.',
      });
    }

    throw error;
  }
};
