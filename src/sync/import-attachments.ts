import {
  ingestMessages,
  type IngestedMessage,
  type IngestMessage,
  type IngestMessageAttachment,
  uploadMessageAttachment,
} from 'twenty-sdk/logic-function';

import { getMailboxPath } from 'src/graph/get-mailbox-path';
import { type GraphClient, GraphError } from 'src/graph/graph-client';
import { type GraphAttachment } from 'src/graph/types';

const MAX_ATTACHMENTS_PER_MESSAGE = 20;
const MAX_ATTACHMENT_SIZE_BYTES = 25 * 1024 * 1024;
const MAX_FILENAME_LENGTH = 255;

const shortenFilename = (name: string): string => {
  const extension = name.match(/\.[^.]{1,20}$/)?.[0] ?? '';

  return name.length <= MAX_FILENAME_LENGTH
    ? name
    : `${name.slice(0, MAX_FILENAME_LENGTH - extension.length)}${extension}`;
};

export const importAttachments = async ({
  graph,
  mailboxAddress,
  messageChannelId,
  messages,
  ingestedMessages,
  messageIdsWithAttachments,
  deadline,
}: {
  graph: GraphClient;
  mailboxAddress: string;
  messageChannelId: string;
  messages: IngestMessage[];
  ingestedMessages: IngestedMessage[];
  messageIdsWithAttachments: Set<string>;
  deadline: number;
}): Promise<{ isComplete: boolean }> => {
  const pendingIds = new Set(
    ingestedMessages
      .filter(
        ({ externalId, hasAttachments }) =>
          !hasAttachments && messageIdsWithAttachments.has(externalId),
      )
      .map(({ externalId }) => externalId),
  );

  for (const message of messages) {
    if (!pendingIds.has(message.externalId)) {
      continue;
    }

    if (Date.now() > deadline) {
      return { isComplete: false };
    }

    const messagePath = `${getMailboxPath(mailboxAddress)}/messages/${message.externalId}/attachments`;

    try {
      const { value } = await graph.json<{ value: GraphAttachment[] }>(
        `${messagePath}?$select=id,name,size,isInline`,
      );
      const files = value
        .filter(
          (attachment) =>
            attachment['@odata.type'] === '#microsoft.graph.fileAttachment' &&
            !attachment.isInline &&
            attachment.size <= MAX_ATTACHMENT_SIZE_BYTES,
        )
        .slice(0, MAX_ATTACHMENTS_PER_MESSAGE);
      const attachments: IngestMessageAttachment[] = [];

      for (const file of files) {
        attachments.push(
          await uploadMessageAttachment({
            filename: shortenFilename(file.name?.trim() || 'attachment'),
            content: await graph.bytes(`${messagePath}/${file.id}/$value`),
          }),
        );
      }

      if (attachments.length > 0) {
        await ingestMessages({
          messageChannelId,
          messages: [{ ...message, attachments }],
        });
      }
    } catch (error) {
      // Transient errors replay the page; anything else would block the mailbox forever on one file
      if (
        error instanceof GraphError &&
        (error.isTransient || error.status === 401)
      ) {
        throw error;
      }

      console.error(
        `[shared-mailboxes] skipped the attachments of ${message.externalId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  return { isComplete: true };
};
