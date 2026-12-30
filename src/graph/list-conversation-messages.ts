import { type GraphClient } from 'src/graph/graph-client';
import { type GraphMessage } from 'src/graph/types';

type ConversationMessage = Pick<
  GraphMessage,
  'id' | 'receivedDateTime' | 'isDraft' | 'from'
>;

export const listConversationMessages = async ({
  graph,
  mailboxPath,
  conversationId,
}: {
  graph: GraphClient;
  mailboxPath: string;
  conversationId: string;
}): Promise<ConversationMessage[]> => {
  const filter = encodeURIComponent(
    `conversationId eq '${conversationId.replaceAll("'", "''")}'`,
  );
  const { value } = await graph.json<{ value: ConversationMessage[] }>(
    `${mailboxPath}/messages?$select=id,receivedDateTime,isDraft,from&$top=100&$filter=${filter}`,
  );

  return value
    .filter(({ isDraft }) => !isDraft)
    .sort((first, second) =>
      (second.receivedDateTime ?? '').localeCompare(
        first.receivedDateTime ?? '',
      ),
    );
};
