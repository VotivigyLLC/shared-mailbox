import { t } from 'twenty-sdk/front-component';

import { type MailboxView } from 'src/types/mailbox';

export const describeMailboxStatus = (mailbox: MailboxView): string => {
  if (mailbox.isPaused) {
    return t('Paused');
  }

  if (!mailbox.isInitialSyncComplete || mailbox.lastSyncedAt === null) {
    return t('Importing emails');
  }

  return t('Last synced {date}', {
    date: new Date(mailbox.lastSyncedAt).toLocaleString(),
  });
};
