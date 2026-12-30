import {
  type IngestMessage,
  type IngestMessageParticipant,
} from 'twenty-sdk/logic-function';

import { type GraphMessage, type GraphRecipient } from 'src/graph/types';
import { type MailFolder } from 'src/types/mailbox';

const MAX_TEXT_LENGTH = 262_144;
const MAX_SUBJECT_LENGTH = 998;
const MAX_DISPLAY_NAME_LENGTH = 255;
const MAX_HANDLE_LENGTH = 512;
const MAX_PARTICIPANTS = 256;

const EMAIL_ADDRESS_PATTERN = /^[^\s@]+@[^\s@]+$/;
const FORWARD_SUBJECT_PATTERN = /^\s*(fw|fwd)\s*:/i;

const removeNullCharacters = (value: string) => value.replaceAll('\u0000', '');

const toParticipant = (
  role: IngestMessageParticipant['role'],
  recipient: GraphRecipient | null | undefined,
): IngestMessageParticipant[] => {
  const handle = recipient?.emailAddress?.address?.trim().toLowerCase() ?? '';

  // Exchange also returns internal X.500 names, which are not addresses
  if (!EMAIL_ADDRESS_PATTERN.test(handle) || handle.length > MAX_HANDLE_LENGTH) {
    return [];
  }

  const displayName = removeNullCharacters(recipient?.emailAddress?.name ?? '')
    .trim()
    .slice(0, MAX_DISPLAY_NAME_LENGTH);

  return [{ role, handle, ...(displayName === '' ? {} : { displayName }) }];
};

const getText = ({ subject, body, uniqueBody }: GraphMessage): string => {
  // uniqueBody drops quoted history, which for a forward is the content that matters
  const isForward = FORWARD_SUBJECT_PATTERN.test(subject ?? '');
  const uniqueText = uniqueBody?.content.trim() ?? '';
  const text =
    isForward || uniqueText === '' ? (body?.content.trim() ?? '') : uniqueText;

  return removeNullCharacters(text).slice(0, MAX_TEXT_LENGTH);
};

export const toIngestMessage = ({
  message,
  folder,
  mailboxAddress,
}: {
  message: GraphMessage;
  folder: MailFolder;
  mailboxAddress: string;
}): IngestMessage | null => {
  const [sender] = toParticipant('FROM', message.from ?? message.sender);
  const receivedAt = message.receivedDateTime ?? message.sentDateTime;

  if (message.isDraft || sender === undefined || receivedAt === null) {
    return null;
  }

  return {
    externalId: message.id,
    threadExternalId: message.conversationId ?? message.id,
    subject: removeNullCharacters(message.subject ?? '').slice(
      0,
      MAX_SUBJECT_LENGTH,
    ),
    text: getText(message),
    receivedAt: new Date(receivedAt),
    participants: [
      // Twenty calls a message outgoing when the sender is the channel, so mail sent from an alias needs the mailbox address
      folder === 'sentitems' ? { ...sender, handle: mailboxAddress } : sender,
      ...(message.toRecipients ?? []).flatMap((recipient) =>
        toParticipant('TO', recipient),
      ),
      ...(message.ccRecipients ?? []).flatMap((recipient) =>
        toParticipant('CC', recipient),
      ),
      ...(message.bccRecipients ?? []).flatMap((recipient) =>
        toParticipant('BCC', recipient),
      ),
    ].slice(0, MAX_PARTICIPANTS),
  };
};
