import 'server-only';
import { prisma } from './prisma';
import { profitReport } from './profitReport.js';
import { lossSnapshot, notificationsEnabled } from './lossAlertsDomain.js';
import { revalidatePublicCatalog } from './publicCatalogRevalidation';

const key = 'internal:loss-alerts:v1';

async function sendAlert(rows) {
  const token = process.env.LOSS_ALERT_BOT_TOKEN;
  const chat = process.env.LOSS_ALERT_CHAT_ID;
  if (!token || !/^[1-9]\d+$/.test(chat || '')) throw Error('Missing private loss alert configuration');
  const names = rows.slice(0, 10).map(r =>
    String(r.name || r.id).replace(/[\r\n]/g, ' ').slice(0, 90) + ' · ' +
    String(r.sku || r.variant || r.id).slice(0, 48));
  const text = ['هشدار زیان دبی خرید · تعداد موارد جدید ' + rows.length,
    ...names, 'فهرست کامل در پنل مدیریت، پایش سودآوری'].join('\n');
  const res = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text, protect_content: true }),
  });
  if (!res.ok || !(await res.json()).ok) throw Error('Delivery failed');
}

export async function reviewRateRisks(invalidate = true) {
  try {
    if (invalidate) revalidatePublicCatalog();
    const pending = await prisma.$transaction(async tx => {
      // Serialize overlapping manual and scheduled reviews across instances.
      await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(681274102)`;
      const rows = await profitReport(tx, null, true);
      const enabled = notificationsEnabled(process.env);
      const prior = enabled && await tx.setting.findUnique({ where: { key } });
      const { keys, added } = lossSnapshot(rows, prior ? JSON.parse(prior.value) : []);
      if (enabled) {
        if (added.length && (!process.env.LOSS_ALERT_BOT_TOKEN ||
          !/^[1-9]\d+$/.test(process.env.LOSS_ALERT_CHAT_ID || '')))
          throw Error('Configure a private owner chat before enabling alerts');
        const value = JSON.stringify(keys);
        // Reserve the episode durably before network I/O (at most once).
        if (value !== (prior?.value ?? '[]'))
          await tx.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
      }
      return enabled ? added : [];
    }, { timeout: 20000 });
    if (pending.length) await sendAlert(pending);
    return true;
  } catch {
    console.error('Loss review or alert delivery failed. Inspect delivery before any manual retry.');
    return false;
  }
}
