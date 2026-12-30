const EMAIL_ADDRESS_PATTERN = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

export const parseAddresses = (value: unknown, label: string): string[] => {
  const entries = (Array.isArray(value) ? value : [value ?? ''])
    .flatMap((entry) => String(entry).split(/[,;]/))
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');
  const invalid = entries.find((entry) => !EMAIL_ADDRESS_PATTERN.test(entry));

  if (invalid !== undefined) {
    throw new Error(`"${invalid}" in ${label} is not an email address.`);
  }

  return [...new Set(entries)];
};
