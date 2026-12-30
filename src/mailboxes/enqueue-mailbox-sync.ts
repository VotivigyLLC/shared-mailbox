import { enqueueJobs } from 'twenty-sdk/logic-function';

import { SYNC_FOLDER_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import { MAIL_FOLDERS } from 'src/types/mailbox';

const MAX_JOBS_PER_CALL = 200;

export const enqueueMailboxSync = async (
  messageChannelIds: string[],
): Promise<void> => {
  const jobs = messageChannelIds.flatMap((messageChannelId) =>
    MAIL_FOLDERS.map((folder) => ({ payload: { messageChannelId, folder } })),
  );

  for (let index = 0; index < jobs.length; index += MAX_JOBS_PER_CALL) {
    await enqueueJobs({
      logicFunctionUniversalIdentifier: SYNC_FOLDER_UNIVERSAL_IDENTIFIER,
      jobs: jobs.slice(index, index + MAX_JOBS_PER_CALL),
    });
  }
};
