import { defineLogicFunction, type RoutePayload } from 'twenty-sdk/define';
import {
  deleteMessageChannel,
  type LogicFunctionExecutionContext,
} from 'twenty-sdk/logic-function';

import { ROUTE_PATHS } from 'src/constants/route-paths';
import { REMOVE_MAILBOX_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import { buildMailboxesView } from 'src/mailboxes/build-mailboxes-view';
import { findOwnMailbox } from 'src/mailboxes/find-own-mailbox';
import { deleteMailboxState } from 'src/mailboxes/mailbox-store';
import { type RouteResult } from 'src/types/mailbox';

export const removeMailboxHandler = async (
  { body }: Pick<RoutePayload<Record<string, unknown>>, 'body'>,
  { userWorkspaceId }: Pick<LogicFunctionExecutionContext, 'userWorkspaceId'>,
): Promise<RouteResult> => {
  const channel = await findOwnMailbox(body?.mailboxId, userWorkspaceId);

  if (channel !== undefined) {
    await deleteMessageChannel(channel.id);
    await deleteMailboxState(channel.id);
  }

  return { ok: true, view: await buildMailboxesView(userWorkspaceId) };
};

export default defineLogicFunction({
  universalIdentifier: REMOVE_MAILBOX_UNIVERSAL_IDENTIFIER,
  name: 'remove-mailbox',
  description: 'Removes a shared mailbox and its emails from Twenty.',
  timeoutSeconds: 120,
  handler: removeMailboxHandler,
  httpRouteTriggerSettings: {
    path: ROUTE_PATHS.remove,
    httpMethod: 'POST',
    isAuthRequired: true,
  },
});
