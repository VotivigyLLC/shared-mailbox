# Shared Mailboxes for Twenty

Use Microsoft 365 shared mailboxes in [Twenty](https://twenty.com). Sign in once
with your own Microsoft account, then connect each shared mailbox it can open.

## What it does

- Checks access to a shared mailbox before connecting it.
- Syncs its Inbox and Sent Items every few minutes, with attachments.
- Links emails to People by address and, if you choose, creates missing People.
- Sends replies written in Twenty from the shared address, in the same thread.
- Starts new emails and follows up from workflows or your own systems, stopping
  once someone replies: see [SENDING.md](https://github.com/VotivigyLLC/shared-mailbox/blob/main/SENDING.md).
- Has separate visibility, contact creation and pause settings per mailbox.

Setup takes a Microsoft Entra app registration: see [SETUP.md](https://github.com/VotivigyLLC/shared-mailbox/blob/main/SETUP.md). For
installing, updating and removing it on a live server, see
[DEPLOY.md](https://github.com/VotivigyLLC/shared-mailbox/blob/main/DEPLOY.md).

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

## Privacy

- The app talks only to Microsoft Graph and your Twenty server. Nothing is sent
  to Votivigy or any other service, and there is no AI or tracking.
- Synced emails and attachments are stored in your Twenty workspace. Emails you
  send go to Microsoft 365.
- Removing a mailbox deletes its synced emails from Twenty, not from Microsoft
  365. People the app created stay. Uninstalling without removing mailboxes
  first leaves their emails in Twenty.

## Pricing

The app is free. You need a Microsoft 365 plan with Exchange Online, and your
Twenty plan may meter the runs of app code.

## Support

Report problems and ask questions in
[GitHub issues](https://github.com/VotivigyLLC/shared-mailbox/issues).
Leave out email content and secrets.

If you find Shared Mailboxes for Twenty useful, you can
[buy me a coffee](https://votivigyllc.github.io/shared-mailbox/?qj_open=1).

[![Buy me a coffee](https://api.quietjar.com/api/widget/image/eyJzaXRlIjoicWpfYjRlNDUyN2UyYzdlZGMzYjVjNzc1NmM0IiwiY3VycmVuY3kiOiJ1c2QiLCJsYWJlbHMiOnsiaGVhZGxpbmUiOiJCdXkgbWUgYSBjb2ZmZWUiLCJib2R5IjoiSWYgeW91IGZpbmQgU2hhcmVkIE1haWxib3hlcyBmb3IgVHdlbnR5IHVzZWZ1bCB5b3UgY2FuIGJ1eSBtZSBhIGNvZmZlZSIsImFjdGlvbiI6IkRvbmF0ZSIsImljb24iOiJwaWdneSJ9LCJzdHlsZSI6eyJjb2xvciI6IiM2ZDI4ZDkiLCJmb250Ijoicm91bmRlZCJ9LCJjbG9zZSI6eyJlbmFibGVkIjp0cnVlLCJhZnRlciI6InNlc3Npb24iLCJkYXlzIjo3fSwiZG9uYXRpb24iOnsiaGlkZURheXMiOjMwfSwicG9zaXRpb24iOnsiY29ybmVyIjoiYm90dG9tLXJpZ2h0In0sIm1vbnRobHkiOmZhbHNlLCJpbWFnZSI6eyJzaXplIjoic21hbGwifX0.png)](https://votivigyllc.github.io/shared-mailbox/?qj_open=1)

This is an independent app, not made or endorsed by Microsoft or Twenty.

## Development

See [SETUP.md](https://github.com/VotivigyLLC/shared-mailbox/blob/main/SETUP.md#development). Changes are listed in
[CHANGELOG.md](https://github.com/VotivigyLLC/shared-mailbox/blob/main/CHANGELOG.md).

## License

[MIT](https://github.com/VotivigyLLC/shared-mailbox/blob/main/LICENSE)
