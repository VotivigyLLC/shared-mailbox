import { type IngestMessage } from 'twenty-sdk/logic-function';

import { type ContactCreationPolicy } from 'src/types/mailbox';

export type ContactCandidate = {
  address: string;
  firstName: string;
  lastName: string;
};

const AUTOMATED_SENDER_PATTERN =
  /^(no-?reply|do-?not-?reply|mailer-daemon|postmaster|bounces?|notifications?)([+._-]|@)/;

const getDomain = (address: string) => address.split('@').at(-1) ?? '';

const splitName = (
  displayName: string | undefined,
  address: string,
): Pick<ContactCandidate, 'firstName' | 'lastName'> => {
  const name = displayName?.replace(/^['"]+|['"]+$/g, '').trim() ?? '';

  if (name === '' || name.includes('@')) {
    return { firstName: address.split('@')[0], lastName: '' };
  }

  const [lastName, firstName] = name.split(',').map((part) => part.trim());

  if (firstName) {
    return { firstName, lastName };
  }

  const [first, ...rest] = name.split(/\s+/);

  return { firstName: first, lastName: rest.join(' ') };
};

export const selectContactCandidates = ({
  messages,
  policy,
  mailboxAddress,
  internalAddresses,
}: {
  messages: IngestMessage[];
  policy: ContactCreationPolicy;
  mailboxAddress: string;
  internalAddresses: string[];
}): ContactCandidate[] => {
  if (policy === 'NONE') {
    return [];
  }

  const internalDomains = new Set(internalAddresses.map(getDomain));
  const candidates = new Map<string, ContactCandidate>();

  for (const { participants } of messages) {
    const isOutgoing = participants.some(
      ({ role, handle }) => role === 'FROM' && handle === mailboxAddress,
    );

    if (!isOutgoing && policy === 'SENT') {
      continue;
    }

    for (const { role, handle, displayName } of participants) {
      if (
        // Other recipients of incoming mail never dealt with this mailbox themselves
        (isOutgoing ? role !== 'FROM' : role === 'FROM') &&
        !internalDomains.has(getDomain(handle)) &&
        !AUTOMATED_SENDER_PATTERN.test(handle) &&
        !candidates.has(handle)
      ) {
        candidates.set(handle, {
          address: handle,
          ...splitName(displayName, handle),
        });
      }
    }
  }

  return [...candidates.values()];
};
