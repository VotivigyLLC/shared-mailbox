import { defineLogicFunction } from 'twenty-sdk/define';

import {
  MAILBOX_OPTIONS_UNIVERSAL_IDENTIFIER,
  SEND_NEW_EMAIL_UNIVERSAL_IDENTIFIER,
} from 'src/constants/universal-identifiers';
import { sendEmail } from 'src/sending/send-email';

export default defineLogicFunction({
  universalIdentifier: SEND_NEW_EMAIL_UNIVERSAL_IDENTIFIER,
  name: 'send-new-email',
  description:
    'Starts an email thread from a shared mailbox, or follows up in an earlier one unless someone replied.',
  timeoutSeconds: 120,
  handler: sendEmail,
  workflowActionTriggerSettings: {
    label: 'Send from shared mailbox',
    icon: 'IconMail',
    inputSchema: [
      {
        type: 'object',
        properties: {
          mailbox: {
            type: 'string',
            label: 'Shared mailbox',
            optionsLogicFunctionUniversalIdentifier:
              MAILBOX_OPTIONS_UNIVERSAL_IDENTIFIER,
          },
          to: { type: 'string', label: 'To' },
          cc: { type: 'string', label: 'Cc' },
          bcc: { type: 'string', label: 'Bcc' },
          subject: { type: 'string', label: 'Subject' },
          body: { type: 'string', label: 'Body', multiline: true },
          isHtml: { type: 'boolean', label: 'Body is HTML' },
          threadId: {
            type: 'string',
            label: 'Thread to follow up (empty for a new email)',
          },
          sendEvenIfReplied: {
            type: 'boolean',
            label: 'Follow up even if someone replied',
          },
        },
      },
    ],
    outputSchema: [
      {
        type: 'object',
        properties: {
          isSent: { type: 'boolean' },
          hasReply: { type: 'boolean' },
          threadId: { type: 'string' },
          messageId: { type: 'string' },
        },
      },
    ],
  },
});
