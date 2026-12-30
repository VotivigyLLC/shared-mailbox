import {
  getConnection,
  listMessageChannels,
  type SendAppMessagePayload,
  type SendAppMessageRecipient,
  type SendAppMessageResult,
} from 'twenty-sdk/logic-function';

import { getMailboxPath } from 'src/graph/get-mailbox-path';
import { createGraphClient, type GraphClient } from 'src/graph/graph-client';
import { listConversationMessages } from 'src/graph/list-conversation-messages';
import { completeAndSendDraft } from 'src/sending/complete-and-send-draft';

// Larger files need upload sessions, which Microsoft lists as unreliable on shared mailboxes
const MAX_ATTACHMENT_SIZE_BYTES = 3 * 1024 * 1024 - 1;
const DOWNLOAD_TIMEOUT_MILLISECONDS = 30_000;

const toGraphRecipients = (recipients: SendAppMessageRecipient[]) =>
  recipients.map(({ handle, displayName }) => ({
    emailAddress: { address: handle, ...(displayName ? { name: displayName } : {}) },
  }));

// Reply all in Twenty also lists the mailbox itself, which would mail it a copy of its own reply
const withoutMailbox = (
  recipients: SendAppMessageRecipient[],
  mailboxAddress: string,
) => {
  const others = recipients.filter(
    ({ handle }) => handle.toLowerCase() !== mailboxAddress,
  );

  return others.length > 0 ? others : recipients;
};

const findMessageToAnswer = async ({
  graph,
  mailboxPath,
  payload,
}: {
  graph: GraphClient;
  mailboxPath: string;
  payload: SendAppMessagePayload;
}): Promise<string> => {
  const inReplyToExternalId =
    payload.conversationStyle === 'email'
      ? payload.email.inReplyToExternalId
      : null;

  if (inReplyToExternalId !== null) {
    return inReplyToExternalId;
  }

  const [latest] = await listConversationMessages({
    graph,
    mailboxPath,
    conversationId: payload.threadExternalId,
  });

  if (latest === undefined) {
    throw new Error('This conversation no longer exists in the mailbox.');
  }

  return latest.id;
};

const downloadAttachments = (
  attachments: SendAppMessagePayload['attachments'],
) =>
  Promise.all(
    attachments.map(async ({ filename, contentType, downloadUrl }) => {
      const response = await fetch(downloadUrl, {
        signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MILLISECONDS),
      });

      if (!response.ok) {
        throw new Error(`Could not read the attachment ${filename}.`);
      }

      return {
        '@odata.type': '#microsoft.graph.fileAttachment',
        name: filename,
        contentType,
        contentBytes: Buffer.from(await response.arrayBuffer()).toString(
          'base64',
        ),
      };
    }),
  );

export const sendReply = async (
  payload: SendAppMessagePayload,
): Promise<SendAppMessageResult> => {
  const oversized = payload.attachments.find(
    ({ size }) => size > MAX_ATTACHMENT_SIZE_BYTES,
  );

  if (oversized !== undefined) {
    throw new Error(`${oversized.filename} is larger than 3 MB.`);
  }

  const channel = (await listMessageChannels()).find(
    ({ id }) => id === payload.messageChannelId,
  );

  if (channel === undefined) {
    throw new Error('This shared mailbox is no longer connected.');
  }

  const connection = await getConnection(payload.connectedAccountId);
  const graph = createGraphClient(connection.accessToken ?? '');
  const mailboxPath = getMailboxPath(channel.handle);
  const attachments = await downloadAttachments(payload.attachments);
  const messageId = await findMessageToAnswer({ graph, mailboxPath, payload });

  const draft = await graph.json<{ id: string }>(
    `${mailboxPath}/messages/${messageId}/createReply`,
    { method: 'POST', body: {} },
  );

  await completeAndSendDraft({
    graph,
    mailboxPath,
    mailboxAddress: channel.handle,
    draftId: draft.id,
    attachments,
    content: {
      toRecipients: toGraphRecipients(
        withoutMailbox(payload.recipients, channel.handle),
      ),
      ...(payload.conversationStyle === 'email'
        ? {
            subject: payload.email.subject,
            ccRecipients: toGraphRecipients(payload.email.cc),
            bccRecipients: toGraphRecipients(payload.email.bcc),
            body: { contentType: 'html', content: payload.email.html },
          }
        : { body: { contentType: 'text', content: payload.text } }),
    },
  });

  return { externalId: draft.id, sentAt: new Date().toISOString() };
};
