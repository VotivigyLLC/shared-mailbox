import {
  type AppMessageChannel,
  listMessageChannels,
} from 'twenty-sdk/logic-function';

import { listOwnConnections } from 'src/mailboxes/build-mailboxes-view';

export const findOwnMailbox = async (
  mailboxId: unknown,
  userWorkspaceId: string | null,
): Promise<AppMessageChannel | undefined> => {
  const { own } = await listOwnConnections(userWorkspaceId);
  const ownIds = new Set(own.map(({ id }) => id));

  return (await listMessageChannels()).find(
    (channel) =>
      channel.id === mailboxId && ownIds.has(channel.connectedAccountId),
  );
};
