import { getMailboxPath } from 'src/graph/get-mailbox-path';
import { type GraphClient } from 'src/graph/graph-client';
import { type GraphDeltaPage, type GraphMessage } from 'src/graph/types';
import { type MailFolder } from 'src/types/mailbox';

const PAGE_SIZE = 40;
const MAX_REQUESTS_PER_BATCH = 20;

const MESSAGE_FIELDS = [
  'id',
  'conversationId',
  'subject',
  'receivedDateTime',
  'sentDateTime',
  'isDraft',
  'hasAttachments',
  'from',
  'sender',
  'toRecipients',
  'ccRecipients',
  'bccRecipients',
  'body',
  'uniqueBody',
].join(',');

const toGraphDate = (isoDate: string) => isoDate.replace(/\.\d+Z$/, 'Z');

export const fetchDeltaPage = ({
  graph,
  mailboxAddress,
  folder,
  importSince,
  cursor,
}: {
  graph: GraphClient;
  mailboxAddress: string;
  folder: MailFolder;
  importSince: string;
  cursor: string | null;
}): Promise<GraphDeltaPage> => {
  const parameters = [
    '$select=id',
    'changeType=created',
    `$filter=${encodeURIComponent(`receivedDateTime ge ${toGraphDate(importSince)}`)}`,
  ].join('&');

  return graph.json<GraphDeltaPage>(
    cursor ??
      `${getMailboxPath(mailboxAddress)}/mailFolders/${folder}/messages/delta?${parameters}`,
    { preferences: [`odata.maxpagesize=${PAGE_SIZE}`] },
  );
};

export const fetchMessages = async ({
  graph,
  mailboxAddress,
  messageIds,
}: {
  graph: GraphClient;
  mailboxAddress: string;
  messageIds: string[];
}): Promise<GraphMessage[]> => {
  const messages: GraphMessage[] = [];

  for (
    let index = 0;
    index < messageIds.length;
    index += MAX_REQUESTS_PER_BATCH
  ) {
    const results = await graph.batchGet<GraphMessage>(
      messageIds
        .slice(index, index + MAX_REQUESTS_PER_BATCH)
        .map(
          (messageId) =>
            `${getMailboxPath(mailboxAddress)}/messages/${messageId}?$select=${MESSAGE_FIELDS}`,
        ),
    );

    messages.push(
      ...results.filter((message): message is GraphMessage => message !== null),
    );
  }

  return messages;
};
