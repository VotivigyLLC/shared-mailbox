import { defineLogicFunction } from 'twenty-sdk/define';
import {
  type IdentifyAccountPayload,
  type IdentifyAccountResult,
} from 'twenty-sdk/logic-function';

import { IDENTIFY_ACCOUNT_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import { createGraphClient } from 'src/graph/graph-client';

export const identifyAccountHandler = async ({
  accessToken,
}: IdentifyAccountPayload): Promise<IdentifyAccountResult> => {
  const user = await createGraphClient(accessToken).json<{
    id: string;
    mail: string | null;
    userPrincipalName: string;
    displayName: string | null;
  }>('/me?$select=id,mail,userPrincipalName,displayName');
  const handle = user.mail ?? user.userPrincipalName;

  return {
    externalAccountId: user.id,
    handle,
    name: user.displayName ?? handle,
  };
};

export default defineLogicFunction({
  universalIdentifier: IDENTIFY_ACCOUNT_UNIVERSAL_IDENTIFIER,
  name: 'identify-account',
  description: 'Reads which Microsoft 365 user signed in.',
  timeoutSeconds: 15,
  handler: identifyAccountHandler,
});
