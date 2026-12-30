import { defineApplication } from 'twenty-sdk/define';

import {
  APP_DESCRIPTION,
  APP_DISPLAY_NAME,
  APPLICATION_UNIVERSAL_IDENTIFIER,
} from 'src/constants/universal-identifiers';

export default defineApplication({
  universalIdentifier: APPLICATION_UNIVERSAL_IDENTIFIER,
  displayName: APP_DISPLAY_NAME,
  description: APP_DESCRIPTION,
  logo: 'public/logo.svg',
  galleryImages: ['public/gallery/mailboxes.png'],
  author: 'Votivigy LLC',
  category: 'Communication',
  websiteUrl: 'https://github.com/VotivigyLLC/shared-mailbox',
  issueReportUrl: 'https://github.com/VotivigyLLC/shared-mailbox/issues',
  serverVariables: {
    MICROSOFT_CLIENT_ID: {
      description: 'Application (client) ID of the Microsoft Entra app.',
      isSecret: false,
      isRequired: true,
    },
    MICROSOFT_CLIENT_SECRET: {
      description: 'Client secret value of the Microsoft Entra app.',
      isSecret: true,
      isRequired: true,
    },
  },
});
