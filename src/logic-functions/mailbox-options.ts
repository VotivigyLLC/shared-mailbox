import { defineLogicFunction } from 'twenty-sdk/define';
import { listMessageChannels } from 'twenty-sdk/logic-function';

import { MAILBOX_OPTIONS_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';

export const mailboxOptionsHandler = async () =>
  (await listMessageChannels()).map(({ id, handle }) => ({
    value: id,
    label: handle,
  }));

export default defineLogicFunction({
  universalIdentifier: MAILBOX_OPTIONS_UNIVERSAL_IDENTIFIER,
  name: 'mailbox-options',
  description: 'Lists the connected shared mailboxes for the workflow step.',
  timeoutSeconds: 10,
  handler: mailboxOptionsHandler,
});
