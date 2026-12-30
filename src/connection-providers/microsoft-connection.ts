import { defineConnectionProvider } from 'twenty-sdk/define';

import { CONNECTION_PROVIDER_NAME } from 'src/constants/connection-provider-name';
import {
  MICROSOFT_AUTHORIZE_URL,
  MICROSOFT_TOKEN_URL,
} from 'src/constants/microsoft-endpoints';
import {
  CONNECTION_PROVIDER_UNIVERSAL_IDENTIFIER,
  IDENTIFY_ACCOUNT_UNIVERSAL_IDENTIFIER,
  ON_CONNECT_UNIVERSAL_IDENTIFIER,
  ON_DISCONNECT_UNIVERSAL_IDENTIFIER,
} from 'src/constants/universal-identifiers';

export default defineConnectionProvider({
  universalIdentifier: CONNECTION_PROVIDER_UNIVERSAL_IDENTIFIER,
  name: CONNECTION_PROVIDER_NAME,
  displayName: 'Microsoft 365',
  type: 'oauth',
  scope: 'WORKSPACE',
  oauth: {
    authorizationEndpoint: MICROSOFT_AUTHORIZE_URL,
    tokenEndpoint: MICROSOFT_TOKEN_URL,
    scopes: [
      'openid',
      'profile',
      'email',
      'offline_access',
      'https://graph.microsoft.com/User.Read',
      'https://graph.microsoft.com/Mail.ReadWrite.Shared',
      'https://graph.microsoft.com/Mail.Send.Shared',
    ],
    clientIdVariable: 'MICROSOFT_CLIENT_ID',
    clientSecretVariable: 'MICROSOFT_CLIENT_SECRET',
    authorizationParams: { prompt: 'select_account' },
    tokenRequestContentType: 'form-urlencoded',
    usePkce: true,
  },
  identifyAccountLogicFunctionUniversalIdentifier:
    IDENTIFY_ACCOUNT_UNIVERSAL_IDENTIFIER,
  onConnectLogicFunctionUniversalIdentifier: ON_CONNECT_UNIVERSAL_IDENTIFIER,
  onDisconnectLogicFunctionUniversalIdentifier:
    ON_DISCONNECT_UNIVERSAL_IDENTIFIER,
});
