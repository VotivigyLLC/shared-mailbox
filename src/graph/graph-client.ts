import { GRAPH_API_URL } from 'src/constants/microsoft-endpoints';

export class GraphError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'GraphError';
  }

  get isTransient(): boolean {
    return this.status === 429 || this.status >= 500;
  }

  get isSyncStateExpired(): boolean {
    return this.status === 410 || /syncstate|resync/i.test(this.code);
  }
}

// Immutable ids survive moves between folders and the trip from draft to Sent Items
const PREFERENCES = ['IdType="ImmutableId"', 'outlook.body-content-type="text"'];
const REQUEST_TIMEOUT_MILLISECONDS = 60_000;

export type GraphClient = ReturnType<typeof createGraphClient>;

type GraphRequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  preferences?: string[];
};

const buildGraphError = (status: number, body: string): GraphError => {
  try {
    const { error } = JSON.parse(body);

    return new GraphError(
      status,
      error?.code ?? '',
      error?.message ?? `Microsoft Graph returned ${status}`,
    );
  } catch {
    return new GraphError(status, '', `Microsoft Graph returned ${status}`);
  }
};

export const createGraphClient = (accessToken: string) => {
  const send = async (
    pathOrUrl: string,
    { method = 'GET', body, preferences = [] }: GraphRequestOptions = {},
  ): Promise<Response> => {
    const url = pathOrUrl.startsWith('/')
      ? `${GRAPH_API_URL}${pathOrUrl}`
      : pathOrUrl;

    if (new URL(url).origin !== new URL(GRAPH_API_URL).origin) {
      throw new Error('Refusing to send the Microsoft token to another host');
    }

    const response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Prefer: [...PREFERENCES, ...preferences].join(', '),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MILLISECONDS),
    });

    if (!response.ok) {
      throw buildGraphError(response.status, await response.text());
    }

    return response;
  };

  return {
    json: async <TResult>(
      pathOrUrl: string,
      options?: GraphRequestOptions,
    ): Promise<TResult> =>
      (await (await send(pathOrUrl, options)).json()) as TResult,
    bytes: async (path: string): Promise<Uint8Array> =>
      new Uint8Array(await (await send(path)).arrayBuffer()),
    run: async (path: string, options: GraphRequestOptions): Promise<void> => {
      await send(path, options);
    },
    // Batch entries do not inherit the headers of the batch request
    batchGet: async <TResult>(paths: string[]): Promise<(TResult | null)[]> => {
      const { responses } = await (
        await send('/$batch', {
          method: 'POST',
          body: {
            requests: paths.map((path, index) => ({
              id: String(index),
              method: 'GET',
              url: path,
              headers: { Prefer: PREFERENCES.join(', ') },
            })),
          },
        })
      ).json();

      const responsesById = new Map<
        string,
        { status: number; body: TResult }
      >(
        responses.map(
          (response: { id: string; status: number; body: TResult }) => [
            response.id,
            response,
          ],
        ),
      );

      return paths.map((_, index) => {
        const response = responsesById.get(String(index));

        if (response?.status === 404) {
          return null;
        }

        if (response?.status !== 200) {
          throw buildGraphError(
            response?.status ?? 502,
            JSON.stringify(response?.body ?? {}),
          );
        }

        return response.body;
      });
    },
  };
};
