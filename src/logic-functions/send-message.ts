import { defineLogicFunction } from 'twenty-sdk/define';

import { SEND_MESSAGE_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import { sendReply } from 'src/sending/send-reply';

export default defineLogicFunction({
  universalIdentifier: SEND_MESSAGE_UNIVERSAL_IDENTIFIER,
  name: 'send-message',
  description: 'Sends a reply written in Twenty from its shared mailbox.',
  timeoutSeconds: 120,
  handler: sendReply,
});
