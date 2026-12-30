import { RestApiClient } from 'twenty-client-sdk/rest';
import { t } from 'twenty-sdk/front-component';

import { type ROUTE_PATHS } from 'src/constants/route-paths';
import { type RouteResult } from 'src/types/mailbox';

export const postRoute = async (
  path: (typeof ROUTE_PATHS)[keyof typeof ROUTE_PATHS],
  body: Record<string, unknown> = {},
): Promise<RouteResult> => {
  try {
    return await new RestApiClient().post<RouteResult>(`/s${path}`, body);
  } catch {
    return { ok: false, error: t('Something went wrong. Try again.') };
  }
};
