import { defineLogicFunction } from 'twenty-sdk/define';

import { SYNC_FOLDER_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import { syncFolder, SYNC_TIMEOUT_SECONDS } from 'src/sync/sync-folder';

export default defineLogicFunction({
  universalIdentifier: SYNC_FOLDER_UNIVERSAL_IDENTIFIER,
  name: 'sync-folder',
  description: 'Imports the new emails of one folder of a shared mailbox.',
  timeoutSeconds: SYNC_TIMEOUT_SECONDS,
  handler: syncFolder,
});
