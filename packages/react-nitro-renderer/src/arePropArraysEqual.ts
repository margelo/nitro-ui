/** Native prop arrays contain primitive values; objects keep identity semantics. */
export function arePropArraysEqual(
  values: readonly unknown[],
  previousValues: readonly unknown[],
): boolean {
  if (values.length !== previousValues.length) {
    return false;
  }
  // A performance benchmark showed that Hermes compared prop arrays faster
  // with findIndex than with entries() iteration.
  // It also visits sparse slots, preserving comparisons with undefined.
  const changedIndex = values.findIndex((value, index) => {
    const previousValue = previousValues[index];
    return value !== previousValue;
  });
  return changedIndex === -1;
}
