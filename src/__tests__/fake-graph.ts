import { vi } from 'vitest';

export type FakeRequest = {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: any;
};

type FakeResponse = { status?: number; body?: unknown };

export const stubGraph = (handle: (request: FakeRequest) => FakeResponse) => {
  const requests: FakeRequest[] = [];
  const respond = (request: FakeRequest) => {
    requests.push(request);

    return handle(request);
  };

  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const request: FakeRequest = {
      method: init.method ?? 'GET',
      url: decodeURIComponent(url).replace(
        'https://graph.microsoft.com/v1.0',
        '',
      ),
      headers: (init.headers ?? {}) as Record<string, string>,
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    };

    if (request.url === '/$batch') {
      return Response.json({
        responses: request.body.requests.map((entry: any) => {
          const { status = 200, body } = respond({
            ...entry,
            url: decodeURIComponent(entry.url),
          });

          return { id: entry.id, status, body };
        }),
      });
    }

    const { status = 200, body } = respond(request);

    if (body instanceof Uint8Array) {
      return new Response(body.slice(), { status });
    }

    return new Response(body === undefined ? null : JSON.stringify(body), {
      status,
    });
  });

  return requests;
};

export const graphMessage = (
  id: string,
  overrides: Record<string, unknown> = {},
) => ({
  id,
  conversationId: `conversation-${id}`,
  subject: 'Hello',
  receivedDateTime: '2026-01-02T03:04:05Z',
  sentDateTime: '2026-01-02T03:04:00Z',
  isDraft: false,
  hasAttachments: false,
  from: { emailAddress: { address: 'Ada@Client.test', name: 'Ada Lovelace' } },
  toRecipients: [{ emailAddress: { address: 'support@example.test' } }],
  body: { contentType: 'text', content: 'New text\n\nOld quoted text' },
  uniqueBody: { contentType: 'text', content: 'New text' },
  ...overrides,
});
