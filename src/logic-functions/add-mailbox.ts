import { defineLogicFunction, type RoutePayload } from 'twenty-sdk/define';
import {
  createMessageChannel,
  deleteMessageChannel,
  listMessageChannels,
  type LogicFunctionExecutionContext,
} from 'twenty-sdk/logic-function';

import { PERSON_EMAILS_FIELD_UNIVERSAL_IDENTIFIER } from 'src/constants/person-emails-field-universal-identifier';
import { ROUTE_PATHS } from 'src/constants/route-paths';
import {
  ADD_MAILBOX_UNIVERSAL_IDENTIFIER,
  MESSAGING_PROVIDER_UNIVERSAL_IDENTIFIER,
} from 'src/constants/universal-identifiers';
import { getMailboxPath } from 'src/graph/get-mailbox-path';
import { createGraphClient } from 'src/graph/graph-client';
import {
  buildMailboxesView,
  listOwnConnections,
} from 'src/mailboxes/build-mailboxes-view';
import { describeGraphError } from 'src/mailboxes/describe-graph-error';
import { enqueueMailboxSync } from 'src/mailboxes/enqueue-mailbox-sync';
import { isOneOf } from 'src/mailboxes/is-one-of';
import { setMailboxSettings } from 'src/mailboxes/mailbox-store';
import {
  CONTACT_CREATION_POLICIES,
  IMPORT_DAYS,
  MAIL_FOLDERS,
  type RouteResult,
  VISIBILITIES,
} from 'src/types/mailbox';

const EMAIL_ADDRESS_PATTERN = /^[^\s@/?#]+@[^\s@/?#]+\.[^\s@/?#]+$/;
const DAY_MILLISECONDS = 86_400_000;

export const addMailboxHandler = async (
  { body }: Pick<RoutePayload<Record<string, unknown>>, 'body'>,
  { userWorkspaceId }: Pick<LogicFunctionExecutionContext, 'userWorkspaceId'>,
): Promise<RouteResult> => {
  const address =
    typeof body?.address === 'string' ? body.address.trim().toLowerCase() : '';
  const { connectionId, visibility, contactCreation, importDays } = body ?? {};

  if (!EMAIL_ADDRESS_PATTERN.test(address)) {
    return { ok: false, error: 'Enter a valid email address.' };
  }

  if (
    !isOneOf(VISIBILITIES, visibility) ||
    !isOneOf(CONTACT_CREATION_POLICIES, contactCreation) ||
    !isOneOf(IMPORT_DAYS, importDays)
  ) {
    return { ok: false, error: 'Some mailbox settings are not valid.' };
  }

  const { own } = await listOwnConnections(userWorkspaceId);
  const connection = own.find(({ id }) => id === connectionId);

  if (connection === undefined) {
    return { ok: false, error: 'Connect your Microsoft 365 account first.' };
  }

  if (connection.authFailedAt !== null) {
    return { ok: false, error: 'Reconnect your Microsoft 365 account first.' };
  }

  if (
    (await listMessageChannels()).some((channel) => channel.handle === address)
  ) {
    return { ok: false, error: `${address} is already connected.` };
  }

  const graph = createGraphClient(connection.accessToken ?? '');

  try {
    for (const folder of MAIL_FOLDERS) {
      await graph.json(
        `${getMailboxPath(address)}/mailFolders/${folder}/messages?$select=id&$top=1`,
      );
    }
  } catch (error) {
    return { ok: false, error: describeGraphError(error, address) };
  }

  const channel = await createMessageChannel({
    connectedAccountId: connection.id,
    handle: address,
    visibility,
    participantHandleFieldUniversalIdentifier:
      PERSON_EMAILS_FIELD_UNIVERSAL_IDENTIFIER,
    messagingProvider: {
      universalIdentifier: MESSAGING_PROVIDER_UNIVERSAL_IDENTIFIER,
    },
  });

  try {
    await setMailboxSettings(channel.id, {
      importSince: new Date(
        Date.now() - importDays * DAY_MILLISECONDS,
      ).toISOString(),
      contactCreation,
      isPaused: false,
    });
  } catch (error) {
    await deleteMessageChannel(channel.id);
    throw error;
  }

  await enqueueMailboxSync([channel.id]);

  return { ok: true, view: await buildMailboxesView(userWorkspaceId) };
};

export default defineLogicFunction({
  universalIdentifier: ADD_MAILBOX_UNIVERSAL_IDENTIFIER,
  name: 'add-mailbox',
  description: 'Checks access to a shared mailbox and starts syncing it.',
  timeoutSeconds: 60,
  handler: addMailboxHandler,
  httpRouteTriggerSettings: {
    path: ROUTE_PATHS.add,
    httpMethod: 'POST',
    isAuthRequired: true,
  },
});
