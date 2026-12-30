import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  type FakeRequest,
  graphMessage,
  stubGraph,
} from 'src/__tests__/fake-graph';

const { store, sdk } = vi.hoisted(() => {
  const store = new Map<string, any>();

  return {
    store,
    sdk: {
      kv: {
        get: vi.fn(async (key: string) => store.get(key) ?? null),
        set: vi.fn(async (key: string, value: unknown) => {
          store.set(key, value);
        }),
      },
      listMessageChannels: vi.fn(),
      getConnection: vi.fn(),
      reportConnectionAuthFailure: vi.fn(),
      ingestMessages: vi.fn(),
      uploadMessageAttachment: vi.fn(),
    },
  };
});

vi.mock('twenty-sdk/logic-function', () => sdk);
vi.mock('twenty-client-sdk/core', () => ({ CoreApiClient: vi.fn() }));

import { syncFolder } from 'src/sync/sync-folder';

const FOLDER_KEY = 'folder:channel:inbox';
const DELTA_LINK =
  'https://graph.microsoft.com/v1.0/users/x/messages/delta?$deltatoken=1';
const NEXT_LINK =
  'https://graph.microsoft.com/v1.0/users/x/messages/delta?$skiptoken=1';

const run = () => syncFolder({ messageChannelId: 'channel', folder: 'inbox' });
const messageIdOf = ({ url }: FakeRequest) =>
  url.match(/\/messages\/([^/?]+)\?/)?.[1] ?? '';

beforeEach(() => {
  store.clear();
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  store.set('settings:channel', {
    importSince: '2026-01-01T00:00:00.000Z',
    contactCreation: 'NONE',
    isPaused: false,
  });
  sdk.kv.get.mockImplementation(async (key) => store.get(key) ?? null);
  sdk.kv.set.mockImplementation(async (key, value) => {
    store.set(key, value);
  });
  sdk.listMessageChannels.mockResolvedValue([
    {
      id: 'channel',
      handle: 'support@example.test',
      connectedAccountId: 'connection',
      isSyncEnabled: true,
    },
  ]);
  sdk.getConnection.mockResolvedValue({
    accessToken: 'token',
    handle: 'me@example.test',
  });
  sdk.ingestMessages.mockImplementation(async ({ messages }) =>
    messages.map(({ externalId }: { externalId: string }) => ({
      externalId,
      hasAttachments: false,
    })),
  );
  sdk.uploadMessageAttachment.mockImplementation(async ({ filename }) => ({
    fileId: `file-${filename}`,
    label: filename,
  }));
});

describe('syncFolder', () => {
  it('imports every page and saves the position for the next run', async () => {
    const requests = stubGraph((request) => {
      if (request.url.includes('skiptoken')) {
        return {
          body: {
            value: [{ id: 'b' }, { id: 'gone', '@removed': {} }],
            '@odata.deltaLink': DELTA_LINK,
          },
        };
      }
      if (request.url.includes('/delta')) {
        return {
          body: { value: [{ id: 'a' }], '@odata.nextLink': NEXT_LINK },
        };
      }

      return { body: graphMessage(messageIdOf(request)) };
    });

    expect(await run()).toEqual({ status: 'COMPLETE' });
    expect(
      sdk.ingestMessages.mock.calls.map(([{ messages }]) =>
        messages.map(({ externalId }: any) => externalId),
      ),
    ).toEqual([['a'], ['b']]);
    expect(store.get(FOLDER_KEY)).toMatchObject({
      cursor: DELTA_LINK,
      isInitialSyncComplete: true,
      leaseExpiresAt: null,
      lastError: null,
    });
    expect(requests[0].url).toContain(
      'receivedDateTime ge 2026-01-01T00:00:00Z',
    );
    expect(
      requests.every(({ headers }) =>
        headers.Prefer.includes('IdType="ImmutableId"'),
      ),
    ).toBe(true);
  });

  it('does nothing while another run holds the folder', async () => {
    store.set(FOLDER_KEY, {
      leaseExpiresAt: new Date(Date.now() + 60_000).toISOString(),
    });
    const requests = stubGraph(() => ({}));

    expect(await run()).toEqual({ status: 'SKIPPED' });
    expect(requests).toHaveLength(0);
  });

  it('starts over when Microsoft no longer accepts the saved position', async () => {
    store.set(FOLDER_KEY, { cursor: DELTA_LINK, leaseExpiresAt: null });
    const requests = stubGraph(({ url }) =>
      url.includes('deltatoken')
        ? { status: 410, body: { error: { code: 'syncStateNotFound' } } }
        : { body: { value: [], '@odata.deltaLink': `${DELTA_LINK}2` } },
    );

    expect(await run()).toEqual({ status: 'COMPLETE' });
    expect(requests).toHaveLength(2);
    expect(store.get(FOLDER_KEY).cursor).toBe(`${DELTA_LINK}2`);
  });

  it('keeps the position and frees the folder when throttled', async () => {
    store.set(FOLDER_KEY, { cursor: DELTA_LINK, leaseExpiresAt: null });
    stubGraph(() => ({ status: 429, body: {} }));

    expect(await run()).toEqual({ status: 'THROTTLED' });
    expect(store.get(FOLDER_KEY)).toMatchObject({
      cursor: DELTA_LINK,
      leaseExpiresAt: null,
    });
  });

  it('explains lost access and reports a rejected sign-in', async () => {
    stubGraph(() => ({ status: 403, body: {} }));
    await expect(run()).rejects.toThrow();
    expect(store.get(FOLDER_KEY).lastError).toContain('Full Access');
    expect(sdk.reportConnectionAuthFailure).not.toHaveBeenCalled();

    stubGraph(() => ({ status: 401, body: {} }));
    await expect(run()).rejects.toThrow();
    expect(sdk.reportConnectionAuthFailure).toHaveBeenCalledOnce();
  });

  it('retries a rejected message for several runs before skipping it', async () => {
    stubGraph((request) =>
      request.url.includes('/delta')
        ? { body: { value: [{ id: 'bad' }], '@odata.deltaLink': DELTA_LINK } }
        : { body: graphMessage('bad') },
    );
    sdk.ingestMessages.mockRejectedValue(new Error('rejected'));

    for (let attempt = 0; attempt < 5; attempt++) {
      await expect(run()).rejects.toThrow('rejected');
      expect(store.get(FOLDER_KEY).cursor).toBeNull();
    }

    expect(await run()).toEqual({ status: 'COMPLETE' });
    expect(store.get(FOLDER_KEY)).toMatchObject({
      cursor: DELTA_LINK,
      ingestFailures: 0,
    });
  });

  it('adds file attachments and leaves out inline images', async () => {
    const file = { '@odata.type': '#microsoft.graph.fileAttachment', size: 3 };
    stubGraph((request) => {
      if (request.url.includes('/delta')) {
        return {
          body: { value: [{ id: 'a' }], '@odata.deltaLink': DELTA_LINK },
        };
      }
      if (request.url.endsWith('/$value')) {
        return { body: new Uint8Array([1, 2, 3]) };
      }
      if (request.url.includes('/attachments')) {
        return {
          body: {
            value: [
              { ...file, id: 'f1', name: 'quote.pdf', isInline: false },
              { ...file, id: 'f2', name: 'logo.png', isInline: true },
            ],
          },
        };
      }

      return { body: graphMessage('a', { hasAttachments: true }) };
    });

    await run();

    expect(sdk.uploadMessageAttachment).toHaveBeenCalledOnce();
    expect(
      sdk.ingestMessages.mock.lastCall?.[0].messages[0].attachments,
    ).toEqual([{ fileId: 'file-quote.pdf', label: 'quote.pdf' }]);
  });
});
