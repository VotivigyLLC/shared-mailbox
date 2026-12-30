import { useState } from 'react';
import { enqueueSnackbar, t } from 'twenty-sdk/front-component';
import { InlineBanner, SkeletonLine } from 'twenty-ui/components/feedback';
import { LightButton } from 'twenty-ui/components/input';
import { useTheme } from 'twenty-ui/theme';

import { ROUTE_PATHS } from 'src/constants/route-paths';
import { AddMailboxForm } from 'src/front-components/components/AddMailboxForm';
import { MailboxCard } from 'src/front-components/components/MailboxCard';
import { OnMountEffect } from 'src/front-components/components/OnMountEffect';
import { postRoute } from 'src/front-components/utils/post-route';
import { type MailboxesView } from 'src/types/mailbox';

const STATUS_CHECK_INTERVAL_MILLISECONDS = 3_000;
const STATUS_CHECK_LIMIT = 6;

const findLastSyncedAt = (view: MailboxesView, mailboxId: unknown) =>
  view.mailboxes.find(({ id }) => id === mailboxId)?.lastSyncedAt;

export const SharedMailboxSettings = () => {
  const theme = useTheme();
  const [view, setView] = useState<MailboxesView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = async () => {
    const result = await postRoute(ROUTE_PATHS.list);

    if (result.ok) {
      setView(result.view);
      setLoadError(null);
    } else {
      setLoadError(result.error);
    }
  };

  const handleAdd = async (
    mailbox: Record<string, unknown>,
  ): Promise<string | null> => {
    const result = await postRoute(ROUTE_PATHS.add, mailbox);

    if (!result.ok) {
      return result.error;
    }

    setView(result.view);

    return null;
  };

  const waitForSync = async (startView: MailboxesView, mailboxId: unknown) => {
    const previousSyncedAt = findLastSyncedAt(startView, mailboxId);

    for (let check = 0; check < STATUS_CHECK_LIMIT; check++) {
      await new Promise((resolve) =>
        setTimeout(resolve, STATUS_CHECK_INTERVAL_MILLISECONDS),
      );

      const result = await postRoute(ROUTE_PATHS.list);

      if (!result.ok) {
        return;
      }

      setView(result.view);

      if (findLastSyncedAt(result.view, mailboxId) !== previousSyncedAt) {
        return;
      }
    }
  };

  const handleRequest = async (
    path: (typeof ROUTE_PATHS)[keyof typeof ROUTE_PATHS],
    body: Record<string, unknown>,
  ) => {
    const result = await postRoute(path, body);

    if (!result.ok) {
      enqueueSnackbar({ message: result.error, variant: 'error' });
      return;
    }

    setView(result.view);

    if (path === ROUTE_PATHS.sync) {
      enqueueSnackbar({
        message: t('Sync started. New emails appear in a moment.'),
        variant: 'success',
      });
      await waitForSync(result.view, body.mailboxId);
    }
  };

  const failedConnection = view?.connections.find(
    ({ isAuthFailed }) => isAuthFailed,
  );

  return (
    <div
      style={{
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        gap: theme.spacing[8],
        width: '100%',
      }}
    >
      <OnMountEffect onMount={load} />
      {view === null && loadError === null && <SkeletonLine />}
      {loadError !== null && (
        <InlineBanner
          status="error"
          action={
            <InlineBanner.Action onClick={load}>
              {t('Retry')}
            </InlineBanner.Action>
          }
        >
          {loadError}
        </InlineBanner>
      )}
      {view !== null && view.connections.length === 0 && (
        <InlineBanner status="info">
          {view.hasConnectionsOwnedByOthers
            ? t(
                'Only the person who connected a Microsoft 365 account can manage its mailboxes. To add your own, connect your account in the Overview tab.',
              )
            : t(
                'Connect your Microsoft 365 account in the Overview tab, then come back to add shared mailboxes.',
              )}
        </InlineBanner>
      )}
      {failedConnection !== undefined && (
        <InlineBanner status="error">
          {t('Reconnect {account} in the Overview tab to resume syncing.', {
            account: failedConnection.handle,
          })}
        </InlineBanner>
      )}
      {view?.mailboxes.map((mailbox) => (
        <MailboxCard
          key={mailbox.id}
          mailbox={mailbox}
          onRequest={handleRequest}
        />
      ))}
      {view !== null && view.connections.length > 0 && (
        <AddMailboxForm connections={view.connections} onAdd={handleAdd} />
      )}
      {view !== null && view.mailboxes.length > 0 && (
        <div>
          <LightButton onClick={load}>{t('Refresh status')}</LightButton>
        </div>
      )}
    </div>
  );
};
