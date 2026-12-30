import { MetadataApiClient } from 'twenty-client-sdk/metadata';
import { describe, expect, it } from 'vitest';

import { APPLICATION_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';

describe('App installation', () => {
  it('installs on a Twenty server', async () => {
    const { findManyApplications } = await new MetadataApiClient().query({
      findManyApplications: { id: true, universalIdentifier: true },
    });

    expect(
      findManyApplications.map(
        ({ universalIdentifier }: { universalIdentifier: string }) =>
          universalIdentifier,
      ),
    ).toContain(APPLICATION_UNIVERSAL_IDENTIFIER);
  });
});
