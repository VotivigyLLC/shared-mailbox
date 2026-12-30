# Shared Mailboxes for Twenty

Use Microsoft 365 shared mailboxes in [Twenty](https://twenty.com). Sign in once
with your own Microsoft account, then connect each shared mailbox it can open.

## What it does

- Checks access to a shared mailbox before connecting it.
- Syncs its Inbox and Sent Items every few minutes, with attachments.
- Links emails to People by address and, if you choose, creates missing People.
- Sends replies written in Twenty from the shared address, in the same thread.
- Starts new emails and follows up from workflows or your own systems, stopping
  once someone replies: see [SENDING.md](SENDING.md).
- Has separate visibility, contact creation and pause settings per mailbox.

Setup takes a Microsoft Entra app registration: see [SETUP.md](SETUP.md). For
installing, updating and removing it on a live server, see
[DEPLOY.md](DEPLOY.md).

## Who can do what

- Only the member who connected a Microsoft account can add, change or remove
  its mailboxes, because the app acts with that person's access.
- Every member allowed to send email in Twenty can reply from a connected
  mailbox. Microsoft sees the person who connected the account as the sender's
  delegate.
- Anyone who can edit workflows, and every API key of the workspace, can send from
  any connected mailbox.
- "What your team can see" controls how much of each email other members see.

## Limits

- Microsoft does not offer a list of the mailboxes an account can open, so you
  type each address.
- Microsoft does not push changes for shared mailboxes to delegated apps, so new
  mail arrives with the next sync, not instantly.
- Twenty's composer can only reply. New emails start from a workflow or the API,
  without attachments.
- No calendars. Twenty apps cannot create calendar channels yet.
- Files you send must be under 3 MB each. Received files over 25 MB, inline
  images and attached emails are not imported.
- Mail deleted or moved in Outlook stays in Twenty.
- Only Inbox and Sent Items sync, not subfolders. Replies sent from Outlook only
  appear if Exchange saves them in the shared mailbox's Sent Items.

## Development

See [SETUP.md](SETUP.md#development). Changes are listed in
[CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)
