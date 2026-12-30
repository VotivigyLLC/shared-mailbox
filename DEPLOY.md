# Deploying to a live server

The app installs into a running Twenty server through its API. There is nothing
to merge: Twenty's image, your data model, views, workflows and other
customizations are not touched, and upgrading Twenty does not remove the app.

Replace `https://crm.example.com` with your server's address.

## 1. Prepare the server

**Back up** the database and the file storage first.

**Turn on app code.** Twenty's production image runs no app code until
`LOGIC_FUNCTION_TYPE` is set. The app installs without it, but nothing works.
Set it for both the `server` and the `worker` container:

```yaml
LOGIC_FUNCTION_TYPE: LOCAL
LOGIC_FUNCTION_LOCAL_MAX_CONCURRENT_EXECUTIONS: "2"
LOGIC_FUNCTION_LOCAL_MAX_OLD_SPACE_SIZE_MB: "256"
```

A value in `.env` only counts if the Compose file passes it to the containers.
The last two lines keep memory low on a small server; the defaults are 5 and 512
per container.

`LOCAL` runs app code inside Twenty's containers without a sandbox, including
the Code steps of workflows. Use it when you trust every app you install and
everyone who can edit workflows. Otherwise use `LAMBDA`.

**Check that the containers reach the server's public address**, because app code
calls Twenty there. This must print `200` for `server` and for `worker`:

```bash
docker compose exec server curl -s -m 10 -o /dev/null -w '%{http_code}\n' https://crm.example.com/healthz
```

If it does not, give your reverse proxy that host name as a network alias.

**Check that** both containers share the same file storage, the server registers
scheduled jobs (`DISABLE_CRON_JOBS_REGISTRATION` is not `true` on it), and the
server is on Twenty 2.74 or later. Pin the image to a version instead of
`latest`, so that a routine `docker compose pull` does not upgrade Twenty in the
same step.

## 2. Install

```bash
npm install -g twenty@2.76.0
yarn install
twenty auth login --url https://crm.example.com --name production
twenty app publish --private --remote production
twenty app install --remote production
```

Then follow [SETUP.md](SETUP.md) from the redirect URI onwards, using the live
server's address.

`app publish --private` uploads to that server only. Without `--private` it
publishes to npm, for everyone.

## 3. Check

1. Add one mailbox, with contact creation set to **Never** and the shortest
   import period.
2. Wait ten minutes without using **Sync now**. New mail should arrive, which
   shows that scheduled jobs run.
3. Reply to a test email you sent yourself.
4. Add the other mailboxes.

## Updating

1. Raise `version` in `package.json`. The server refuses a version it already
   has.
2. Back up, then publish and install again:

```bash
twenty app publish --private --remote production
twenty app install --remote production
```

Keys, connections, mailboxes and emails are kept. The install step is not needed
if you turn on **Auto-upgrade** under **Show advanced settings** in the app's
Overview tab.

Never change the values in `src/constants/universal-identifiers.ts`: Twenty
would treat the app as a different one.

To go back, check out the earlier code, give it a higher version than the live
one, and publish and install that.

## Removing

The order matters. Uninstalling first removes the connection but leaves the
synced emails in Twenty with no mailbox to manage them.

1. Turn off workflows that use **Send from shared mailbox**, and anything that
   calls the send route.
2. In the **Mailboxes** tab, **Remove** each mailbox. This deletes its emails
   from Twenty, not from Microsoft 365. Skip this step to keep them.
3. Run `twenty app uninstall --remote production`.
4. Clear `MICROSOFT_CLIENT_SECRET` in the **Config** tab. Uninstalling keeps the
   app's registration and its keys.
5. In Entra, delete the client secret and the redirect URI, or the whole
   registration if nothing else uses it.
6. Remove `LOGIC_FUNCTION_TYPE` if no other app or workflow Code step needs it.

People that the app created stay in Twenty.
