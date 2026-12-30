import { defineLogicFunction } from 'twenty-sdk/define';
import {
  listMessageChannels,
  updateMessageChannel,
} from 'twenty-sdk/logic-function';

import { ON_DISCONNECT_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';

export const onDisconnectHandler = async ({
  connectedAccountId,
}: {
  connectedAccountId: string;
}): Promise<{ stopped: number }> => {
  const channels = await listMessageChannels({ connectedAccountId });

  await Promise.all(
    channels.map(({ id }) => updateMessageChannel({ id, isSyncEnabled: false })),
  );

  return { stopped: channels.length };
};

export default defineLogicFunction({
  universalIdentifier: ON_DISCONNECT_UNIVERSAL_IDENTIFIER,
  name: 'on-disconnect',
  description:
    'Stops syncing the mailboxes of a disconnected account and keeps their emails.',
  timeoutSeconds: 30,
  handler: onDisconnectHandler,
});
