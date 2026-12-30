import { beforeEach, describe, expect, it, vi } from 'vitest';

import { stubGraph } from 'src/__tests__/fake-graph';

const sdk = vi.hoisted(() => ({
  listMessageChannels: vi.fn(),
  getConnection: vi.fn(),
}));

vi.mock('twenty-sdk/logic-function', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...sdk,
}));

import { sendEmailRouteHandler } from 'src/logic-functions/send-email-route';
import { sendEmail } from 'src/sending/send-email';

const MAILBOX = '/users/sales@example.test/messages';
const email = {
  mailbox: 'Sales@example.test',
  to: 'ada@client.test; grace@client.test',
  subject: 'Hello',
  body: 'Hi',
};
const sentMessage = {
  id: 'sent',
  receivedDateTime: '2026-01-01T00:00:00Z',
  from: { emailAddress: { address: 'Sales@example.test' } },
};
const reply = {
  id: 'reply',
  receivedDateTime: '2026-01-02T00:00:00Z',
  from: { emailAddress: { address: 'ada@client.test' } },
};
const summarize = (requests: { method: string; url: string }[]) =>
  requests.map(({ method, url }) => `${method} ${url.split('?')[0]}`);
const stubConversation = (messages: unknown[]) =>
  stubGraph(({ url }) =>
    url.includes('$filter')
      ? { body: { value: messages } }
      : { body: { id: 'draft', conversationId: 'thread' } },
  );

beforeEach(() => {
  sdk.listMessageChannels.mockResolvedValue([
    { id: 'channel', handle: 'sales@example.test', connectedAccountId: 'c' },
  ]);
  sdk.getConnection.mockResolvedValue({ accessToken: 'token' });
});

describe('sendEmail', () => {
  it('starts a new thread and returns its id for later follow-ups', async () => {
    const requests = stubConversation([]);

    expect(await sendEmail(email)).toEqual({
      isSent: true,
      hasReply: false,
      threadId: 'thread',
      messageId: 'draft',
    });
    expect(summarize(requests)).toEqual([
      `POST ${MAILBOX}`,
      `PATCH ${MAILBOX}/draft`,
      `POST ${MAILBOX}/draft/send`,
    ]);
    expect(requests[0].body).toMatchObject({
      subject: 'Hello',
      toRecipients: [
        { emailAddress: { address: 'ada@client.test' } },
        { emailAddress: { address: 'grace@client.test' } },
      ],
      body: { contentType: 'text', content: 'Hi' },
    });
  });

  it('follows up in the same thread when nobody replied', async () => {
    const requests = stubConversation([sentMessage]);
    const result = await sendEmail({
      ...email,
      subject: '',
      threadId: 'thread',
    });

    expect(result).toMatchObject({ isSent: true, threadId: 'thread' });
    expect(summarize(requests)).toContain(`POST ${MAILBOX}/sent/createReply`);
    expect(requests[2].body).not.toHaveProperty('subject');
  });

  it('does not follow up after a reply unless told to', async () => {
    const requests = stubConversation([sentMessage, reply]);
    const followUp = { ...email, threadId: 'thread' };

    expect(await sendEmail(followUp)).toMatchObject({
      isSent: false,
      hasReply: true,
    });
    expect(requests).toHaveLength(1);
    expect(
      await sendEmail({ ...followUp, sendEvenIfReplied: true }),
    ).toMatchObject({ isSent: true, hasReply: true });
  });

  it('refuses incomplete input before contacting Microsoft', async () => {
    const requests = stubConversation([]);

    await expect(sendEmail({ ...email, to: '' })).rejects.toThrow('To');
    await expect(sendEmail({ ...email, to: 'Ada' })).rejects.toThrow('"Ada"');
    await expect(sendEmail({ ...email, body: ' ' })).rejects.toThrow('body');
    await expect(sendEmail({ ...email, subject: '' })).rejects.toThrow(
      'subject',
    );
    await expect(
      sendEmail({ ...email, mailbox: 'other@example.test' }),
    ).rejects.toThrow('not connected');
    expect(requests).toHaveLength(0);
  });

  it('warns that an unconfirmed send may have gone out', async () => {
    stubGraph(({ url }) =>
      url.endsWith('/send')
        ? { status: 504 }
        : { body: { id: 'draft', conversationId: 'thread' } },
    );

    await expect(sendEmail(email)).rejects.toThrow('Check Sent Items');
  });
});

describe('send route', () => {
  const apiKey = { userWorkspaceId: null };

  it('accepts API keys and refuses signed-in members', async () => {
    const requests = stubConversation([]);

    expect(
      await sendEmailRouteHandler({ body: email }, { userWorkspaceId: 'me' }),
    ).toMatchObject({ status: 403 });
    expect(requests).toHaveLength(0);
    expect(await sendEmailRouteHandler({ body: email }, apiKey)).toMatchObject({
      body: { ok: true, threadId: 'thread' },
    });
  });

  it('tells callers whether a failed send may have gone out', async () => {
    stubGraph(({ url }) =>
      url.endsWith('/send') ? { status: 504 } : { body: { id: 'draft' } },
    );

    expect(await sendEmailRouteHandler({ body: email }, apiKey)).toMatchObject({
      status: 422,
      body: { mayHaveBeenSent: true },
    });
    expect(
      await sendEmailRouteHandler({ body: { ...email, to: '' } }, apiKey),
    ).toMatchObject({ status: 422, body: { mayHaveBeenSent: false } });
  });
});
