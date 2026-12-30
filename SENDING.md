# Starting emails and following up

Twenty's composer can only reply from a shared mailbox. To start a thread, use a
workflow step or call the app from another system. Both can also follow up in
the same thread.

## Workflow step

Add **Send from shared mailbox** to a workflow. It returns:

| Output | Meaning |
|---|---|
| `isSent` | Whether an email was sent |
| `hasReply` | Whether someone else has written in the thread |
| `threadId` | Pass it to a later step to follow up |
| `messageId` | The email that was sent, or the latest one in the thread |

A two-step sequence is: **Send from shared mailbox**, then **Delay**, then
**Send from shared mailbox** again with **Thread to follow up** set to the first
step's `threadId`.

A follow-up is skipped when any message in the thread is from another address.
That includes automatic replies and bounces. Set **Follow up even if someone
replied** to send anyway. If the thread is empty, the step starts a new email.

## From another system

```bash
curl https://crm.example.com/s/shared-mailboxes/send \
  -H "Authorization: Bearer $TWENTY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "mailbox": "sales@example.com",
    "to": "ada@example.org",
    "subject": "Hello",
    "body": "<p>Hi Ada</p>",
    "isHtml": true
  }'
```

Optional fields: `cc`, `bcc`, `threadId`, `sendEvenIfReplied`. Address fields
take one address, a comma-separated list, or an array.

| Status | Meaning |
|---|---|
| 200 | See `isSent`: `false` means the follow-up was skipped because of a reply |
| 403 | No valid API key. Signed-in members are refused too |
| 422 | Not sent, with the reason in `error` |

If `mayHaveBeenSent` is `true`, Microsoft did not confirm the send. Look in Sent
Items before trying again, or the person may get the email twice. Treat a
timeout the same way.

**Any API key of the workspace can send from any connected mailbox**, whatever
its role. Create one only for this use and keep it secret.

## What it is not for

This sends one personal email at a time, like Outlook. It adds no unsubscribe
link, keeps no opt-out list, and does not track opens. You need to handle
opt-outs yourself before each send.

Microsoft limits how much a mailbox can send and says Exchange Online is not
meant for bulk mail: see [its
limits](https://learn.microsoft.com/en-us/office365/servicedescriptions/exchange-online-service-description/exchange-online-limits).
For one email to a whole list, use Twenty's own
[Campaigns](https://docs.twenty.com/user-guide/email-campaigns/overview), which
handle unsubscribes.
