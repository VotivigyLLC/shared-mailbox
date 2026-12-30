export const isOneOf = <TValue>(
  values: readonly TValue[],
  value: unknown,
): value is TValue => values.includes(value as TValue);
