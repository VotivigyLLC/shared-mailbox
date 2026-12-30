import { type GraphClient, GraphError } from 'src/graph/graph-client';
import { UnconfirmedSendError } from 'src/sending/unconfirmed-send-error';

export const completeAndSendDraft = async ({
  graph,
  mailboxPath,
  mailboxAddress,
  draftId,
  content,
  attachments = [],
}: {
  graph: GraphClient;
  mailboxPath: string;
  mailboxAddress: string;
  draftId: string;
  content: Record<string, unknown>;
  attachments?: Record<string, unknown>[];
}): Promise<void> => {
  const draftPath = `${mailboxPath}/messages/${draftId}`;
  const discardDraft = () =>
    graph.run(draftPath, { method: 'DELETE' }).catch(() => undefined);

  try {
    await graph.run(draftPath, {
      method: 'PATCH',
      body: { from: { emailAddress: { address: mailboxAddress } }, ...content },
    });

    for (const attachment of attachments) {
      await graph.run(`${draftPath}/attachments`, {
        method: 'POST',
        body: attachment,
      });
    }
  } catch (error) {
    await discardDraft();
    throw error;
  }

  try {
    await graph.run(`${draftPath}/send`, { method: 'POST' });
  } catch (error) {
    // After a timeout or 5xx the message may have gone out under this same id, so only a clear refusal is cleaned up
    if (!(error instanceof GraphError) || error.isTransient) {
      throw new UnconfirmedSendError(mailboxAddress, error);
    }

    await discardDraft();

    if (error.status === 403) {
      throw new Error(
        `The connected Microsoft account is not allowed to send as ${mailboxAddress}. Grant it Send As in Exchange.`,
      );
    }

    throw error;
  }
};
