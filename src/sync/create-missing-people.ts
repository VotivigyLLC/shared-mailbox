import { CoreApiClient } from 'twenty-client-sdk/core';

import { type ContactCandidate } from 'src/sync/select-contact-candidates';

type PersonEmails = {
  primaryEmail?: string | null;
  additionalEmails?: string[] | null;
};

const LOOKUP_SIZE = 50;

const escapeLikePattern = (value: string) => value.replace(/[\\%_]/g, '\\$&');

// Twenty links earlier messages by itself once a person has the address
export const createMissingPeople = async (
  candidates: ContactCandidate[],
): Promise<void> => {
  const client = new CoreApiClient({ runAs: 'application' });

  for (let index = 0; index < candidates.length; index += LOOKUP_SIZE) {
    const batch = candidates.slice(index, index + LOOKUP_SIZE);
    const addresses = batch.map(({ address }) => address);
    const { people } = await client.query({
      people: {
        __args: {
          filter: {
            or: [
              { emails: { primaryEmail: { in: addresses } } },
              ...addresses.map((address) => ({
                emails: {
                  additionalEmails: { like: `%"${escapeLikePattern(address)}"%` },
                },
              })),
            ],
          },
          first: 200,
        },
        edges: {
          node: { emails: { primaryEmail: true, additionalEmails: true } },
        },
      },
    });

    const knownAddresses = new Set(
      (people?.edges ?? []).flatMap(
        ({ node }: { node: { emails?: PersonEmails | null } }) =>
          [
            node.emails?.primaryEmail,
            ...(node.emails?.additionalEmails ?? []),
          ].map((address) => address?.toLowerCase()),
      ),
    );

    for (const { address, firstName, lastName } of batch) {
      if (knownAddresses.has(address)) {
        continue;
      }

      try {
        await client.mutation({
          createPerson: {
            __args: {
              data: {
                name: { firstName, lastName },
                emails: { primaryEmail: address },
              },
            },
            id: true,
          },
        });
      } catch (error) {
        // Two folders can meet the same address at once, and a deleted person still holds theirs
        console.error(
          `[shared-mailboxes] could not create a person: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
  }
};
