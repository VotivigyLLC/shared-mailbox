import { getConnection, listMessageChannels } from 'twenty-sdk/logic-function';

import { getMailboxPath } from 'src/graph/get-mailbox-path';
import { createGraphClient } from 'src/graph/graph-client';
import { listConversationMessages } from 'src/graph/list-conversation-messages';
import { completeAndSendDraft } from 'src/sending/complete-and-send-draft';
import { parseAddresses } from 'src/sending/parse-addresses';

export type SendEmailInput = {
  mailbox?: string;
  to?: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  subject?: string;
  body?: string;
  isHtml?: boolean;
  threadId?: string;
  sendEvenIfReplied?: boolean;
};

export type SendEmailResult = {
  isSent: boolean;
  hasReply: boolean;
  threadId: string;
  messageId: string;
};

const readText = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

const toGraphRecipients = (addresses: string[]) =>
  addresses.map((address) => ({ emailAddress: { address } }));

export const sendEmail = async (
  input: SendEmailInput,
): Promise<SendEmailResult> => {
  const mailbox = readText(input.mailbox).toLowerCase();
  const subject = readText(input.subject);
  const body = readText(input.body);
  const threadId = readText(input.threadId);
  const to = parseAddresses(input.to, 'To');
  const cc = parseAddresses(input.cc, 'Cc');
  const bcc = parseAddresses(input.bcc, 'Bcc');

  if (to.length === 0) {
    throw new Error('Add at least one address in To.');
  }

  if (body === '') {
    throw new Error('The email has no body.');
  }

  if (subject === '' && threadId === '') {
    throw new Error('A new email needs a subject.');
  }

  const channel = (await listMessageChannels()).find(
    ({ id, handle }) => id === mailbox || handle.toLowerCase() === mailbox,
  );

  if (channel === undefined) {
    throw new Error('This shared mailbox is not connected.');
  }

  const connection = await getConnection(channel.connectedAccountId);
  const graph = createGraphClient(connection.accessToken ?? '');
  const mailboxPath = getMailboxPath(channel.handle);
  const content = {
    ...(subject === '' ? {} : { subject }),
    toRecipients: toGraphRecipients(to),
    ccRecipients: toGraphRecipients(cc),
    bccRecipients: toGraphRecipients(bcc),
    body: { contentType: input.isHtml === true ? 'html' : 'text', content: body },
  };

  if (threadId === '') {
    const draft = await graph.json<{ id: string; conversationId: string }>(
      `${mailboxPath}/messages`,
      { method: 'POST', body: content },
    );

    await completeAndSendDraft({
      graph,
      mailboxPath,
      mailboxAddress: channel.handle,
      draftId: draft.id,
      content: {},
    });

    return {
      isSent: true,
      hasReply: false,
      threadId: draft.conversationId,
      messageId: draft.id,
    };
  }

  const messages = await listConversationMessages({
    graph,
    mailboxPath,
    conversationId: threadId,
  });
  const [latest] = messages;

  if (latest === undefined) {
    throw new Error('This conversation no longer exists in the mailbox.');
  }

  const hasReply = messages.some(
    ({ from }) =>
      from?.emailAddress?.address?.toLowerCase() !==
      channel.handle.toLowerCase(),
  );

  if (hasReply && input.sendEvenIfReplied !== true) {
    return { isSent: false, hasReply, threadId, messageId: latest.id };
  }

  const draft = await graph.json<{ id: string }>(
    `${mailboxPath}/messages/${latest.id}/createReply`,
    { method: 'POST', body: {} },
  );

  await completeAndSendDraft({
    graph,
    mailboxPath,
    mailboxAddress: channel.handle,
    draftId: draft.id,
    content,
  });

  return { isSent: true, hasReply, threadId, messageId: draft.id };
};
