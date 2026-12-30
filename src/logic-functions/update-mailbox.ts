import { defineLogicFunction, type RoutePayload } from 'twenty-sdk/define';
import {
  type LogicFunctionExecutionContext,
  updateMessageChannel,
} from 'twenty-sdk/logic-function';

import { ROUTE_PATHS } from 'src/constants/route-paths';
import { UPDATE_MAILBOX_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import { buildMailboxesView } from 'src/mailboxes/build-mailboxes-view';
import { enqueueMailboxSync } from 'src/mailboxes/enqueue-mailbox-sync';
import { findOwnMailbox } from 'src/mailboxes/find-own-mailbox';
import { isOneOf } from 'src/mailboxes/is-one-of';
import {
  getMailboxSettings,
  setMailboxSettings,
} from 'src/mailboxes/mailbox-store';
import {
  CONTACT_CREATION_POLICIES,
  type RouteResult,
  VISIBILITIES,
} from 'src/types/mailbox';

export const updateMailboxHandler = async (
  { body }: Pick<RoutePayload<Record<string, unknown>>, 'body'>,
  { userWorkspaceId }: Pick<LogicFunctionExecutionContext, 'userWorkspaceId'>,
): Promise<RouteResult> => {
  const channel = await findOwnMailbox(body?.mailboxId, userWorkspaceId);
  const settings =
    channel === undefined ? null : await getMailboxSettings(channel.id);

  if (channel === undefined || settings === null) {
    return { ok: false, error: 'This mailbox is no longer connected.' };
  }

  const { visibility, contactCreation, isPaused } = body ?? {};

  if (
    isOneOf(CONTACT_CREATION_POLICIES, contactCreation) ||
    typeof isPaused === 'boolean'
  ) {
    await setMailboxSettings(channel.id, {
      ...settings,
      ...(isOneOf(CONTACT_CREATION_POLICIES, contactCreation)
        ? { contactCreation }
        : {}),
      ...(typeof isPaused === 'boolean' ? { isPaused } : {}),
    });
  }

  if (isOneOf(VISIBILITIES, visibility) || typeof isPaused === 'boolean') {
    await updateMessageChannel({
      id: channel.id,
      ...(isOneOf(VISIBILITIES, visibility) ? { visibility } : {}),
      ...(typeof isPaused === 'boolean' ? { isSyncEnabled: !isPaused } : {}),
    });
  }

  if (isPaused === false) {
    await enqueueMailboxSync([channel.id]);
  }

  return { ok: true, view: await buildMailboxesView(userWorkspaceId) };
};

export default defineLogicFunction({
  universalIdentifier: UPDATE_MAILBOX_UNIVERSAL_IDENTIFIER,
  name: 'update-mailbox',
  description: 'Changes the settings of a shared mailbox.',
  timeoutSeconds: 30,
  handler: updateMailboxHandler,
  httpRouteTriggerSettings: {
    path: ROUTE_PATHS.update,
    httpMethod: 'POST',
    isAuthRequired: true,
  },
});
