import { defineMessagingProvider } from 'twenty-sdk/define';

import {
  CONNECTION_PROVIDER_UNIVERSAL_IDENTIFIER,
  MESSAGING_PROVIDER_UNIVERSAL_IDENTIFIER,
  SEND_MESSAGE_UNIVERSAL_IDENTIFIER,
} from 'src/constants/universal-identifiers';

export default defineMessagingProvider({
  universalIdentifier: MESSAGING_PROVIDER_UNIVERSAL_IDENTIFIER,
  name: 'shared-mailbox-email',
  displayName: 'Shared mailbox email',
  conversationStyle: 'email',
  connectionProviderUniversalIdentifier:
    CONNECTION_PROVIDER_UNIVERSAL_IDENTIFIER,
  sendMessageLogicFunctionUniversalIdentifier:
    SEND_MESSAGE_UNIVERSAL_IDENTIFIER,
});
