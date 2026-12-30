import {
  type IngestedMessage,
  ingestMessages,
  type IngestMessage,
} from 'twenty-sdk/logic-function';

export class IngestFailedError extends Error {
  constructor(cause: unknown) {
    super(cause instanceof Error ? cause.message : String(cause));
    this.name = 'IngestFailedError';
  }
}

// Twenty rejects a whole batch for one bad message, and its errors do not say whether a retry can help.
// Rejected messages are therefore only skipped once the caller has retried the page often enough.
export const ingestPage = async ({
  messageChannelId,
  messages,
  canSkipRejected,
}: {
  messageChannelId: string;
  messages: IngestMessage[];
  canSkipRejected: boolean;
}): Promise<IngestedMessage[]> => {
  if (messages.length === 0) {
    return [];
  }

  try {
    return await ingestMessages({ messageChannelId, messages });
  } catch (batchError) {
    const ingested: IngestedMessage[] = [];
    const rejectedIds: string[] = [];

    for (const message of messages) {
      try {
        ingested.push(
          ...(await ingestMessages({ messageChannelId, messages: [message] })),
        );
      } catch {
        rejectedIds.push(message.externalId);
      }
    }

    if (rejectedIds.length === 0) {
      return ingested;
    }

    const isEverythingRejected = messages.length > 1 && ingested.length === 0;

    if (!canSkipRejected || isEverythingRejected) {
      throw new IngestFailedError(batchError);
    }

    console.error(
      `[shared-mailboxes] skipped ${rejectedIds.length} message(s) Twenty keeps rejecting: ${rejectedIds.join(', ')}`,
    );

    return ingested;
  }
};
