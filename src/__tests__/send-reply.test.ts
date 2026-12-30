import { beforeEach, describe, expect, it, vi } from 'vitest';

import { stubGraph } from 'src/__tests__/fake-graph';

const sdk = vi.hoisted(() => ({
  listMessageChannels: vi.fn(),
  getConnection: vi.fn(),
}));

vi.mock('twenty-sdk/logic-function', () => sdk);

import { sendReply } from 'src/sending/send-reply';

const payload: any = {
  connectedAccountId: 'connection',
  messageChannelId: 'channel',
  threadExternalId: 'conversation',
  text: 'Hi',
  idempotencyKey: 'key',
  recipients: [{ handle: 'ada@client.test', displayName: 'Ada' }],
  attachments: [],
  conversationStyle: 'email',
  email: {
    subject: 'Re: Hello',
    html: '<p>Hi</p>',
    cc: [],
    bcc: [],
    inReplyToExternalId: 'original',
  },
};

beforeEach(() => {
  sdk.listMessageChannels.mockResolvedValue([
    { id: 'channel', handle: 'support@example.test' },
  ]);
  sdk.getConnection.mockResolvedValue({ accessToken: 'token' });
});

const summarize = (requests: { method: string; url: string }[]) =>
  requests.map(({ method, url }) => `${method} ${url.split('?')[0]}`);
const MAILBOX = '/users/support@example.test/messages';

describe('sendReply', () => {
  it('replies from the shared address and returns the id the sync will see', async () => {
    const requests = stubGraph(({ url }) =>
      url.endsWith('/createReply')
        ? { status: 201, body: { id: 'draft' } }
        : url.endsWith('/send')
          ? { status: 202 }
          : { body: {} },
    );

    expect((await sendReply(payload)).externalId).toBe('draft');
    expect(summarize(requests)).toEqual([
      `POST ${MAILBOX}/original/createReply`,
      `PATCH ${MAILBOX}/draft`,
      `POST ${MAILBOX}/draft/send`,
    ]);
    expect(requests[1].body).toMatchObject({
      from: { emailAddress: { address: 'support@example.test' } },
      subject: 'Re: Hello',
      body: { contentType: 'html', content: '<p>Hi</p>' },
    });
  });

  it('leaves the mailbox out of its own reply to others', async () => {
    const requests = stubGraph(() => ({ body: { id: 'draft' } }));

    await sendReply({
      ...payload,
      recipients: [{ handle: 'support@example.test' }, ...payload.recipients],
    });

    expect(requests[1].body.toRecipients).toEqual([
      { emailAddress: { address: 'ada@client.test', name: 'Ada' } },
    ]);
  });

  it('answers the newest message when Twenty does not name one', async () => {
    const requests = stubGraph(({ url }) =>
      url.includes('$filter')
        ? {
            body: {
              value: [
                { id: 'old', receivedDateTime: '2026-01-01T00:00:00Z' },
                { id: 'new', receivedDateTime: '2026-01-02T00:00:00Z' },
              ],
            },
          }
        : { body: { id: 'draft' } },
    );

    await sendReply({
      ...payload,
      email: { ...payload.email, inReplyToExternalId: null },
    });

    expect(summarize(requests)).toContain(`POST ${MAILBOX}/new/createReply`);
  });

  it('removes the draft and explains a missing Send As right', async () => {
    const requests = stubGraph(({ url }) =>
      url.endsWith('/send')
        ? { status: 403, body: { error: { code: 'ErrorSendAsDenied' } } }
        : { body: { id: 'draft' } },
    );

    await expect(sendReply(payload)).rejects.toThrow('Send As');
    expect(summarize(requests).at(-1)).toBe(`DELETE ${MAILBOX}/draft`);
  });

  it('keeps the message when it may have been sent', async () => {
    const requests = stubGraph(({ url }) =>
      url.endsWith('/send') ? { status: 504 } : { body: { id: 'draft' } },
    );

    await expect(sendReply(payload)).rejects.toThrow();
    expect(requests.some(({ method }) => method === 'DELETE')).toBe(false);
  });

  it('refuses large files before contacting Microsoft', async () => {
    const requests = stubGraph(() => ({}));

    await expect(
      sendReply({
        ...payload,
        attachments: [{ filename: 'big.zip', size: 4_000_000 }],
      }),
    ).rejects.toThrow('big.zip is larger than 3 MB');
    expect(requests).toHaveLength(0);
  });
});
