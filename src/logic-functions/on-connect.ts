import { defineLogicFunction } from 'twenty-sdk/define';
import {
  listMessageChannels,
  updateMessageChannel,
} from 'twenty-sdk/logic-function';

import { ON_CONNECT_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import { enqueueMailboxSync } from 'src/mailboxes/enqueue-mailbox-sync';
import { getMailboxSettings } from 'src/mailboxes/mailbox-store';

export const onConnectHandler = async ({
  connectedAccountId,
}: {
  connectedAccountId: string;
}): Promise<{ resumed: number }> => {
  const channels = await listMessageChannels({ connectedAccountId });
  const resumedIds: string[] = [];

  for (const channel of channels) {
    const settings = await getMailboxSettings(channel.id);

    if (settings === null || settings.isPaused) {
      continue;
    }

    await updateMessageChannel({ id: channel.id, isSyncEnabled: true });
    resumedIds.push(channel.id);
  }

  await enqueueMailboxSync(resumedIds);

  return { resumed: resumedIds.length };
};

export default defineLogicFunction({
  universalIdentifier: ON_CONNECT_UNIVERSAL_IDENTIFIER,
  name: 'on-connect',
  description: 'Resumes the mailboxes of an account that signed in again.',
  timeoutSeconds: 60,
  handler: onConnectHandler,
});
