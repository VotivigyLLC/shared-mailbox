export type GraphRecipient = {
  emailAddress?: { address?: string | null; name?: string | null };
};

type GraphBody = { contentType: string; content: string };

export type GraphMessage = {
  id: string;
  conversationId: string | null;
  subject: string | null;
  receivedDateTime: string | null;
  sentDateTime: string | null;
  isDraft: boolean;
  hasAttachments: boolean;
  from?: GraphRecipient | null;
  sender?: GraphRecipient | null;
  toRecipients?: GraphRecipient[];
  ccRecipients?: GraphRecipient[];
  bccRecipients?: GraphRecipient[];
  body?: GraphBody | null;
  uniqueBody?: GraphBody | null;
};

export type GraphAttachment = {
  '@odata.type': string;
  id: string;
  name: string | null;
  size: number;
  isInline: boolean;
};

export type GraphDeltaPage = {
  value: { id: string; '@removed'?: unknown }[];
  '@odata.nextLink'?: string;
  '@odata.deltaLink'?: string;
};
