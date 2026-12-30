import { defineFrontComponent } from 'twenty-sdk/define';

import { SETTINGS_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import { SharedMailboxSettings } from 'src/front-components/components/SharedMailboxSettings';

export default defineFrontComponent({
  universalIdentifier: SETTINGS_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
  name: 'shared-mailbox-settings',
  description: 'Connects shared mailboxes and changes how each one syncs.',
  component: SharedMailboxSettings,
});
