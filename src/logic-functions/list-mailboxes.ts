import { defineLogicFunction, type RoutePayload } from 'twenty-sdk/define';
import { type LogicFunctionExecutionContext } from 'twenty-sdk/logic-function';

import { ROUTE_PATHS } from 'src/constants/route-paths';
import { LIST_MAILBOXES_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import { buildMailboxesView } from 'src/mailboxes/build-mailboxes-view';
import { type RouteResult } from 'src/types/mailbox';

export const listMailboxesHandler = async (
  _payload: RoutePayload,
  { userWorkspaceId }: Pick<LogicFunctionExecutionContext, 'userWorkspaceId'>,
): Promise<RouteResult> => ({
  ok: true,
  view: await buildMailboxesView(userWorkspaceId),
});

export default defineLogicFunction({
  universalIdentifier: LIST_MAILBOXES_UNIVERSAL_IDENTIFIER,
  name: 'list-mailboxes',
  description: 'Lists the shared mailboxes the requesting member connected.',
  timeoutSeconds: 30,
  handler: listMailboxesHandler,
  httpRouteTriggerSettings: {
    path: ROUTE_PATHS.list,
    httpMethod: 'POST',
    isAuthRequired: true,
  },
});
