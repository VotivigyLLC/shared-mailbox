# Setup

Requires Twenty 2.74 or later.

## 1. Register an app in Microsoft Entra

In the [Entra admin center](https://entra.microsoft.com), open **App
registrations** and create or edit a registration:

1. **Supported account types**: accounts in any organizational directory
   (multitenant). The app signs in through Microsoft's shared `organizations`
   address, which refuses single-tenant registrations.
2. **Authentication**: add a **Web** platform with the redirect URI
   `https://<your-twenty-server>/auth/apps/callback`.
3. **API permissions**: add these delegated Microsoft Graph permissions.

   | Permission | Used for |
   |---|---|
   | `User.Read` | Showing which account is connected |
   | `Mail.ReadWrite.Shared` | Reading mail and preparing emails as drafts |
   | `Mail.Send.Shared` | Sending replies and new emails |

   Grant admin consent if your organization blocks user consent.
4. **Certificates & secrets**: create a client secret and copy its value. Note
   when it expires, since syncing stops then.

The permissions only reach mailboxes the signed-in person can already open.

## 2. Give yourself access in Exchange

The person who connects needs these rights on each shared mailbox:

- **Full Access**, to read it and to save replies in its Sent Items.
- **Send As**, to reply from its address. With Send on Behalf instead, recipients
  see "you on behalf of the mailbox".

New rights can take up to an hour to apply.

## 3. Configure Twenty

1. Open the app's registration as a server admin and fill in the **Config** tab:
   `MICROSOFT_CLIENT_ID` is the Application (client) ID and
   `MICROSOFT_CLIENT_SECRET` the secret value. Apps installed from source are
   under **Settings > Developers > Apps**, published ones under **Settings >
   Admin Panel > Apps**.
2. Open **Settings > Apps > Shared Mailboxes**, scroll to **Microsoft 365** and
   choose **Add connection**.
3. Open the **Mailboxes** tab and add a shared mailbox by its address.

## Troubleshooting

| Message | What to do |
|---|---|
| Logic function execution is disabled | Set `LOGIC_FUNCTION_TYPE`: see [DEPLOY.md](DEPLOY.md) |
| `fetch failed` | The containers cannot reach the server's public address: see [DEPLOY.md](DEPLOY.md) |
| Does not have Full Access | Check the Exchange rights, then wait for them to apply |
| Was not found, or it is an alias or group | Use the mailbox's primary address |
| Not allowed to send as | Grant Send As in Exchange |
| Reconnect the Microsoft 365 account | Sign in again from the app's Overview tab |
| `AADSTS50194` at sign-in | The registration is single tenant: see step 1 |
| `AADSTS50011` at sign-in | The redirect URI does not match your server's address |

## Development

Use the Node.js version of `.nvmrc`, Yarn 4 and the Twenty CLI:

```bash
npm install -g twenty
yarn install
twenty local start
twenty auth login --url http://localhost:2020 --name local
twenty app apply --create
```

For a local server, add `http://localhost:2020/auth/apps/callback` as a second
redirect URI. The local development image does not run scheduled jobs, so use
**Sync now** there.

- `yarn lint`, `yarn typecheck` and `yarn test:unit` need no server.
- `yarn test` installs and then uninstalls the app on `TWENTY_API_URL`, by
  default `http://localhost:2020`. Never point it at a workspace you use.
