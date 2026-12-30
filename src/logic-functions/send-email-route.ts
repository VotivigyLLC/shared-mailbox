import { defineLogicFunction, type RoutePayload } from 'twenty-sdk/define';
import {
  type LogicFunctionExecutionContext,
  Response,
} from 'twenty-sdk/logic-function';

import { ROUTE_PATHS } from 'src/constants/route-paths';
import { SEND_EMAIL_ROUTE_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import { sendEmail, type SendEmailInput } from 'src/sending/send-email';
import { UnconfirmedSendError } from 'src/sending/unconfirmed-send-error';

export const sendEmailRouteHandler = async (
  { body }: Pick<RoutePayload<SendEmailInput>, 'body'>,
  { userWorkspaceId }: Pick<LogicFunctionExecutionContext, 'userWorkspaceId'>,
): Promise<Response> => {
  // Routes skip Twenty's send email permission, so members are refused and only admin-issued API keys pass
  if (userWorkspaceId) {
    return new Response(
      { ok: false, error: 'Call this route with an API key.' },
      { status: 403 },
    );
  }

  try {
    return new Response({ ok: true, ...(await sendEmail(body ?? {})) });
  } catch (error) {
    return new Response(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
        mayHaveBeenSent: error instanceof UnconfirmedSendError,
      },
      { status: 422 },
    );
  }
};

export default defineLogicFunction({
  universalIdentifier: SEND_EMAIL_ROUTE_UNIVERSAL_IDENTIFIER,
  name: 'send-email-route',
  description:
    'Lets an API key send or follow up on an email from a shared mailbox.',
  timeoutSeconds: 120,
  handler: sendEmailRouteHandler,
  httpRouteTriggerSettings: {
    path: ROUTE_PATHS.send,
    httpMethod: 'POST',
    isAuthRequired: true,
  },
});
