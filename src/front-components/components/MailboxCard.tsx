import { useState } from 'react';
import { openCommandConfirmationModal, t } from 'twenty-sdk/front-component';
import { InlineBanner } from 'twenty-ui/components/feedback';
import { LightButton } from 'twenty-ui/components/input';
import { Section } from 'twenty-ui/components/layout';
import { useTheme } from 'twenty-ui/theme';

import { ROUTE_PATHS } from 'src/constants/route-paths';
import { SettingSelect } from 'src/front-components/components/SettingSelect';
import { describeMailboxStatus } from 'src/front-components/utils/describe-mailbox-status';
import {
  getContactCreationOptions,
  getVisibilityOptions,
} from 'src/front-components/utils/get-setting-options';
import { type MailboxView, type MailboxVisibility } from 'src/types/mailbox';

type MailboxCardProps = {
  mailbox: MailboxView;
  onRequest: (
    path: (typeof ROUTE_PATHS)[keyof typeof ROUTE_PATHS],
    body: Record<string, unknown>,
  ) => Promise<void>;
};

export const MailboxCard = ({ mailbox, onRequest }: MailboxCardProps) => {
  const theme = useTheme();
  const [isBusy, setIsBusy] = useState(false);

  const request = async (
    path: (typeof ROUTE_PATHS)[keyof typeof ROUTE_PATHS],
    changes: Record<string, unknown> = {},
  ) => {
    setIsBusy(true);
    await onRequest(path, { mailboxId: mailbox.id, ...changes });
    setIsBusy(false);
  };

  const handleRemove = async () => {
    const answer = await openCommandConfirmationModal({
      title: t('Remove {address}?', { address: mailbox.address }),
      subtitle: t(
        'Its emails are deleted from Twenty. Nothing changes in Microsoft 365.',
      ),
      confirmButtonText: t('Remove'),
      confirmButtonAccent: 'danger',
    });

    if (answer === 'confirm') {
      await request(ROUTE_PATHS.remove);
    }
  };

  return (
    <Section.Root>
      <Section.Header
        title={mailbox.address}
        description={describeMailboxStatus(mailbox)}
      />
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: theme.spacing[4],
        }}
      >
        {mailbox.lastError !== null && !mailbox.isPaused && (
          <InlineBanner status="error" layout="compact">
            {mailbox.lastError}
          </InlineBanner>
        )}
        <SettingSelect
          label={t('What your team can see')}
          options={getVisibilityOptions()}
          value={mailbox.visibility as MailboxVisibility}
          onValueChange={(visibility) =>
            request(ROUTE_PATHS.update, { visibility })
          }
          disabled={isBusy}
        />
        <SettingSelect
          label={t('Create contacts')}
          options={getContactCreationOptions()}
          value={mailbox.contactCreation}
          onValueChange={(contactCreation) =>
            request(ROUTE_PATHS.update, { contactCreation })
          }
          disabled={isBusy}
        />
        <div
          style={{ display: 'flex', flexWrap: 'wrap', gap: theme.spacing[2] }}
        >
          {!mailbox.isPaused && (
            <LightButton
              onClick={() => request(ROUTE_PATHS.sync)}
              disabled={isBusy}
            >
              {t('Sync now')}
            </LightButton>
          )}
          <LightButton
            onClick={() =>
              request(ROUTE_PATHS.update, { isPaused: !mailbox.isPaused })
            }
            disabled={isBusy}
          >
            {mailbox.isPaused ? t('Resume') : t('Pause')}
          </LightButton>
          <LightButton onClick={handleRemove} disabled={isBusy}>
            {t('Remove')}
          </LightButton>
        </div>
      </div>
    </Section.Root>
  );
};
