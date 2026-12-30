import { useState } from 'react';
import { t } from 'twenty-sdk/front-component';
import { MainButton, TextInput } from 'twenty-ui/components/input';
import { Section } from 'twenty-ui/components/layout';
import { useTheme } from 'twenty-ui/theme';

import { SettingSelect } from 'src/front-components/components/SettingSelect';
import {
  getContactCreationOptions,
  getVisibilityOptions,
} from 'src/front-components/utils/get-setting-options';
import {
  type ContactCreationPolicy,
  IMPORT_DAYS,
  type MailboxesView,
  type MailboxVisibility,
} from 'src/types/mailbox';

type AddMailboxFormProps = {
  connections: MailboxesView['connections'];
  onAdd: (mailbox: Record<string, unknown>) => Promise<string | null>;
};

export const AddMailboxForm = ({ connections, onAdd }: AddMailboxFormProps) => {
  const theme = useTheme();
  const [address, setAddress] = useState('');
  const [selectedConnectionId, setSelectedConnectionId] = useState(
    connections[0].id,
  );
  const [visibility, setVisibility] = useState<MailboxVisibility>('METADATA');
  const [contactCreation, setContactCreation] =
    useState<ContactCreationPolicy>('NONE');
  const [importDays, setImportDays] = useState('30');
  const [error, setError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  // The selected account may have been removed since
  const connectionId = connections.some(({ id }) => id === selectedConnectionId)
    ? selectedConnectionId
    : connections[0].id;

  const handleAdd = async () => {
    setIsAdding(true);
    setError(null);

    const addError = await onAdd({
      connectionId,
      address,
      visibility,
      contactCreation,
      importDays: Number(importDays),
    });

    setIsAdding(false);
    setError(addError);

    if (addError === null) {
      setAddress('');
    }
  };

  return (
    <Section.Root>
      <Section.Header
        title={t('Add a shared mailbox')}
        description={t(
          'Your Microsoft account needs Full Access to read it and Send As to send from it. Anyone here who can send email will be able to reply from it, and workflows and API keys can send from it.',
        )}
      />
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: theme.spacing[4],
        }}
      >
        {connections.length > 1 && (
          <SettingSelect
            label={t('Microsoft account')}
            options={connections.map(({ id, handle }) => ({
              value: id,
              label: handle,
            }))}
            value={connectionId}
            onValueChange={setSelectedConnectionId}
            disabled={isAdding}
          />
        )}
        <TextInput
          label={t('Mailbox address')}
          type="email"
          placeholder="support@example.com"
          value={address}
          onValueChange={(value: string) => {
            setAddress(value);
            setError(null);
          }}
          error={error ?? undefined}
          disabled={isAdding}
        />
        <SettingSelect
          label={t('What your team can see')}
          options={getVisibilityOptions()}
          value={visibility}
          onValueChange={setVisibility}
          disabled={isAdding}
        />
        <SettingSelect
          label={t('Create contacts')}
          options={getContactCreationOptions()}
          value={contactCreation}
          onValueChange={setContactCreation}
          disabled={isAdding}
        />
        <SettingSelect
          label={t('Import emails from')}
          options={IMPORT_DAYS.map((days) => ({
            value: String(days),
            label: t('The last {days} days', { days }),
          }))}
          value={importDays}
          onValueChange={setImportDays}
          disabled={isAdding}
        />
        <div>
          <MainButton
            onClick={handleAdd}
            loading={isAdding}
            disabled={isAdding || address.trim() === ''}
          >
            {t('Add mailbox')}
          </MainButton>
        </div>
      </div>
    </Section.Root>
  );
};
