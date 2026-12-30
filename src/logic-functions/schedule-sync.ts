import { defineLogicFunction } from 'twenty-sdk/define';
import { listMessageChannels } from 'twenty-sdk/logic-function';

import { SCHEDULE_SYNC_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import { enqueueMailboxSync } from 'src/mailboxes/enqueue-mailbox-sync';

export const scheduleSyncHandler = async (): Promise<{ mailboxes: number }> => {
  const mailboxIds = (await listMessageChannels())
    .filter(({ isSyncEnabled }) => isSyncEnabled)
    .map(({ id }) => id);

  await enqueueMailboxSync(mailboxIds);

  return { mailboxes: mailboxIds.length };
};

export default defineLogicFunction({
  universalIdentifier: SCHEDULE_SYNC_UNIVERSAL_IDENTIFIER,
  name: 'schedule-sync',
  description: 'Queues a sync of every active shared mailbox.',
  timeoutSeconds: 30,
  handler: scheduleSyncHandler,
  // Microsoft only pushes changes of the signed-in user own mailbox, so shared ones are polled
  cronTriggerSettings: { pattern: '*/5 * * * *', spreadMs: 240_000 },
});
