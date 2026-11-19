// Keep compatibility/debug JSON size separate from the staged bytes a current
// search worker actually downloads. Thresholds stay historical references.
export function searchTransferAdvisory({label, filename, wireSize, advisoryThreshold}) {
  if (!Number.isSafeInteger(wireSize) || wireSize < 0 || !Number.isSafeInteger(advisoryThreshold) || advisoryThreshold <= 0) {
    throw new Error('Invalid search transfer measurement');
  }
  return wireSize > advisoryThreshold
    ? `${label} search transport (${filename}): ${(wireSize / 1024).toFixed(0)} KiB gzip for initial + full-text stages exceeds its ${(advisoryThreshold / 1024).toFixed(0)} KiB slow-connection advisory reference`
    : null;
}
