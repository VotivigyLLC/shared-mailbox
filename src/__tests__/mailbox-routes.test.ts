import { STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { stubGraph } from 'src/__tests__/fake-graph';

const sdk = vi.hoisted(() => ({
  kv: { get: vi.fn(), set: vi.fn(), delete: vi.fn() },
  listConnections: vi.fn(),
  listMessageChannels: vi.fn(),
  createMessageChannel: vi.fn(),
  deleteMessageChannel: vi.fn(),
  enqueueJobs: vi.fn(),
}));

vi.mock('twenty-sdk/logic-function', () => sdk);

import { addMailboxHandler } from 'src/logic-functions/add-mailbox';
import { listMailboxesHandler } from 'src/logic-functions/list-mailboxes';
import { removeMailboxHandler } from 'src/logic-functions/remove-mailbox';

const body = {
  connectionId: 'connection',
  address: ' Support@Example.test ',
  visibility: 'METADATA',
  contactCreation: 'NONE',
  importDays: 30,
};
const channel = {
  id: 'channel',
  handle: 'support@example.test',
  connectedAccountId: 'connection',
  isSyncEnabled: true,
  visibility: 'METADATA',
  displayName: null,
};
const owner = { userWorkspaceId: 'owner' };
const someoneElse = { userWorkspaceId: 'someone-else' };

beforeEach(() => {
  vi.resetAllMocks();
  sdk.kv.get.mockResolvedValue(null);
  sdk.listConnections.mockResolvedValue([
    {
      id: 'connection',
      handle: 'me@example.test',
      userWorkspaceId: 'owner',
      accessToken: 'token',
      authFailedAt: null,
    },
  ]);
  sdk.listMessageChannels.mockResolvedValue([]);
  sdk.createMessageChannel.mockResolvedValue(channel);
});

describe('mailbox routes', () => {
  it('connects a mailbox the account can read and starts its sync', async () => {
    stubGraph(() => ({ body: { value: [] } }));

    expect((await addMailboxHandler({ body }, owner)).ok).toBe(true);
    expect(sdk.createMessageChannel).toHaveBeenCalledWith(
      expect.objectContaining({
        handle: 'support@example.test',
        visibility: 'METADATA',
        participantHandleFieldUniversalIdentifier:
          STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.fields.emails
            .universalIdentifier,
      }),
    );
    expect(sdk.enqueueJobs.mock.calls[0][0].jobs).toHaveLength(2);
  });

  it('refuses a mailbox the account cannot read', async () => {
    stubGraph(() => ({ status: 403, body: {} }));

    expect(await addMailboxHandler({ body }, owner)).toMatchObject({
      ok: false,
      error: expect.stringContaining('Full Access'),
    });
    expect(sdk.createMessageChannel).not.toHaveBeenCalled();
  });

  it('refuses an address that is already connected', async () => {
    sdk.listMessageChannels.mockResolvedValue([channel]);

    expect(await addMailboxHandler({ body }, owner)).toMatchObject({
      ok: false,
    });
  });

  it('never lets another member use, see or remove what the owner connected', async () => {
    const requests = stubGraph(() => ({ body: { value: [] } }));

    expect((await addMailboxHandler({ body }, someoneElse)).ok).toBe(false);
    expect(requests).toHaveLength(0);

    sdk.listMessageChannels.mockResolvedValue([channel]);
    expect(await listMailboxesHandler({} as any, someoneElse)).toEqual({
      ok: true,
      view: {
        connections: [],
        mailboxes: [],
        hasConnectionsOwnedByOthers: true,
      },
    });
    await removeMailboxHandler({ body: { mailboxId: 'channel' } }, someoneElse);
    expect(sdk.deleteMessageChannel).not.toHaveBeenCalled();

    await removeMailboxHandler({ body: { mailboxId: 'channel' } }, owner);
    expect(sdk.deleteMessageChannel).toHaveBeenCalledWith('channel');
  });
});
