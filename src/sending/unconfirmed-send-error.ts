export class UnconfirmedSendError extends Error {
  constructor(mailboxAddress: string, cause: unknown) {
    super(
      `Microsoft did not confirm the send. Check Sent Items of ${mailboxAddress} before trying again.`,
      { cause },
    );
    this.name = 'UnconfirmedSendError';
  }
}
