import { describe, expect, it } from 'vitest';

import { graphMessage } from 'src/__tests__/fake-graph';
import { type GraphMessage } from 'src/graph/types';
import { selectContactCandidates } from 'src/sync/select-contact-candidates';
import { toIngestMessage } from 'src/sync/to-ingest-message';
import { type ContactCreationPolicy, type MailFolder } from 'src/types/mailbox';

const mailboxAddress = 'support@example.test';
const map = (
  overrides: Record<string, unknown> = {},
  folder: MailFolder = 'inbox',
) =>
  toIngestMessage({
    message: graphMessage('1', overrides) as GraphMessage,
    folder,
    mailboxAddress,
  });

describe('toIngestMessage', () => {
  it('lowercases addresses and drops quoted history', () => {
    expect(map()).toMatchObject({
      externalId: '1',
      threadExternalId: 'conversation-1',
      text: 'New text',
      participants: [
        {
          role: 'FROM',
          handle: 'ada@client.test',
          displayName: 'Ada Lovelace',
        },
        { role: 'TO', handle: mailboxAddress },
      ],
    });
  });

  it('keeps the whole body of a forward', () => {
    expect(map({ subject: 'FW: Hello' })?.text).toContain('Old quoted text');
  });

  it('skips drafts and messages without a usable sender', () => {
    expect(map({ isDraft: true })).toBeNull();
    expect(
      map({ from: { emailAddress: { address: '/O=EXCHANGE/CN=ADA' } } }),
    ).toBeNull();
  });

  it('leaves out recipients that are not email addresses', () => {
    expect(
      map({ toRecipients: [{ emailAddress: { address: '/O=EX/CN=X' } }] })
        ?.participants,
    ).toHaveLength(1);
  });

  it('treats mail sent from an alias as sent by the mailbox', () => {
    expect(
      map(
        { from: { emailAddress: { address: 'alias@example.test' } } },
        'sentitems',
      )?.participants[0].handle,
    ).toBe(mailboxAddress);
  });

  it('removes null characters and stays within the text limit', () => {
    const text = map({
      uniqueBody: { contentType: 'text', content: `a\u0000${'b'.repeat(300_000)}` },
    })?.text;

    expect(text).toHaveLength(262_144);
    expect(text?.startsWith('ab')).toBe(true);
  });
});

describe('selectContactCandidates', () => {
  const received = map()!;
  const sent = map(
    {
      from: { emailAddress: { address: mailboxAddress } },
      toRecipients: [
        { emailAddress: { address: 'grace@client.test', name: 'Hopper, Grace' } },
        { emailAddress: { address: 'colleague@example.test' } },
        { emailAddress: { address: 'no-reply@client.test' } },
      ],
    },
    'sentitems',
  )!;
  const select = (policy: ContactCreationPolicy) =>
    selectContactCandidates({
      messages: [received, sent],
      policy,
      mailboxAddress,
      internalAddresses: [mailboxAddress],
    });

  it('follows the policy and leaves out colleagues and automated senders', () => {
    expect(select('NONE')).toEqual([]);
    expect(select('SENT')).toEqual([
      { address: 'grace@client.test', firstName: 'Grace', lastName: 'Hopper' },
    ]);
    expect(select('SENT_AND_RECEIVED').map(({ address }) => address)).toEqual([
      'ada@client.test',
      'grace@client.test',
    ]);
  });
});
