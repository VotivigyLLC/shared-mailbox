import { t } from 'twenty-sdk/front-component';

import {
  type ContactCreationPolicy,
  type MailboxVisibility,
} from 'src/types/mailbox';

export const getVisibilityOptions = (): {
  value: MailboxVisibility;
  label: string;
}[] => [
  { value: 'METADATA', label: t('Only dates and participants') },
  { value: 'SUBJECT', label: t('Also the subject') },
  { value: 'SHARE_EVERYTHING', label: t('Everything') },
];

export const getContactCreationOptions = (): {
  value: ContactCreationPolicy;
  label: string;
}[] => [
  { value: 'NONE', label: t('Never') },
  { value: 'SENT', label: t('For people we email') },
  { value: 'SENT_AND_RECEIVED', label: t('For people we email or hear from') },
];
