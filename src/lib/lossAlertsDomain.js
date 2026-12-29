export function activeRisk(row) {
  if (!['active', 'AVAILABLE'].includes(row.status)) return null;
  return ['UNKNOWN', 'LOSS'].includes(row.result.state) ? row.result.state : null;
}

export function lossSnapshot(records, previous = []) {
  const seen = new Set(previous);
  const losses = new Map();
  for (const row of records) {
    const key = JSON.stringify([row.status, row.id, row.variant ?? null]);
    // A missing quote does not establish recovery from a known loss.
    if (activeRisk(row) === 'UNKNOWN' && seen.has(key)) losses.set(key, row);
    if (activeRisk(row) === 'LOSS' && !row.result.scheduled) losses.set(key, row);
  }
  return {
    keys: [...losses.keys()].sort(),
    added: [...losses].filter(([key]) => !seen.has(key)).map(([, row]) => row),
  };
}

export function notificationsEnabled(env) {
  return env.VERCEL_ENV === 'production' &&
    (!env.VERCEL_TARGET_ENV || env.VERCEL_TARGET_ENV === 'production') &&
    env.TELEGRAM_ALLOW_SEND === 'true' && env.LOSS_ALERTS_ENABLED === 'true';
}
