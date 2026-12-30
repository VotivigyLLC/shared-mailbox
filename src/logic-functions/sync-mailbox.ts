import { defineLogicFunction, type RoutePayload } from 'twenty-sdk/define';
import { type LogicFunctionExecutionContext } from 'twenty-sdk/logic-function';

import { ROUTE_PATHS } from 'src/constants/route-paths';
import { SYNC_MAILBOX_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import { buildMailboxesView } from 'src/mailboxes/build-mailboxes-view';
import { enqueueMailboxSync } from 'src/mailboxes/enqueue-mailbox-sync';
import { findOwnMailbox } from 'src/mailboxes/find-own-mailbox';
import { type RouteResult } from 'src/types/mailbox';

export const syncMailboxHandler = async (
  { body }: Pick<RoutePayload<Record<string, unknown>>, 'body'>,
  { userWorkspaceId }: Pick<LogicFunctionExecutionContext, 'userWorkspaceId'>,
): Promise<RouteResult> => {
  const channel = await findOwnMailbox(body?.mailboxId, userWorkspaceId);

  if (channel === undefined) {
    return { ok: false, error: 'This mailbox is no longer connected.' };
  }

  await enqueueMailboxSync([channel.id]);

  return { ok: true, view: await buildMailboxesView(userWorkspaceId) };
};

export default defineLogicFunction({
  universalIdentifier: SYNC_MAILBOX_UNIVERSAL_IDENTIFIER,
  name: 'sync-mailbox',
  description: 'Starts a sync of one shared mailbox now.',
  timeoutSeconds: 30,
  handler: syncMailboxHandler,
  httpRouteTriggerSettings: {
    path: ROUTE_PATHS.sync,
    httpMethod: 'POST',
    isAuthRequired: true,
  },
});
