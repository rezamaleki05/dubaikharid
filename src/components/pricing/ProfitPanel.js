'use client';
import { activeRisk } from '@/lib/lossAlertsDomain';
import { useState, useEffect } from 'react';
import { forecast } from '@/lib/profitProtection';
const labels = {
  LOSS: 'هشدار فروش با ضرر',
  EVEN: 'سر به سر، بدون سود',
  LOW: 'سود کمتر از هدف',
  HEALTHY: 'سود مناسب',
  UNKNOWN: 'هزینه نامشخص',
};
const colors = {
  LOSS: '#ce2035',
  EVEN: '#be5700',
  LOW: '#967000',
  HEALTHY: '#087b52',
  UNKNOWN: '#64748b',
};
const fmt = (n) => (n == null ? '—' : BigInt(n).toLocaleString('fa-IR'));
const pct = (x) =>
  x == null ? '—' : (Number(x) / 100).toLocaleString('fa-IR') + '٪';
import { useProfit } from './useProfit.js';
export { useProfit };
export function quote(context, p, v) {
  if (!context) return null;
  const variant = v
    ? Object.fromEntries(
        Object.entries(v).map(([k, val]) => [k, val === '' ? null : val]),
      )
    : null;
  return forecast(p, variant, context);
}
export default function ProfitPanel({
  result: r,
  title,
  onPrice,
  onPolicy,
  device = false,
}) {
  if (!r) return null;
  const color = colors[r.state];
  return (
    <section
      dir="rtl"
      style={{
        gridColumn: '1/-1',
        padding: 14,
        borderInlineStart: '4px solid ' + color,
        background: 'var(--admin-light-surface,#fff)',
        color: 'var(--admin-white,#172332)',
        fontSize: 13,
        lineHeight: 2,
        marginBlock: 10,
      }}
    >
      <strong style={{ color }} role={r.blocked ? 'alert' : 'status'}>
        {title} · {r.scheduled ? 'زمان‌بندی شده · ' : ''}
        {labels[r.state]}
      </strong>
      {r.reason ? (
        <div>
          {r.reason} — برای تکمیل اطلاعات، پیش‌نویس مخفی را در تنظیمات سود بررسی
          کنید.
        </div>
      ) : (
        <>
          {r.state === 'LOSS' && (
            <div style={{ color }}>
              قیمت فروش کمتر از قیمت تمام‌شده است. میزان ضرر{' '}
              {fmt(-BigInt(r.profit))} تومان. قیمت فروش یا تخفیف را اصلاح کنید.
            </div>
          )}
          <dl
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit,minmax(155px,1fr))',
              gap: 8,
            }}
          >
            {Object.entries({
              'قیمت خرید': r.purchase,
              'هزینه حمل': device ? null : r.shipping,
              'هزینه‌های جانبی': r.extras,
              'کارمزد پرداخت': r.fee,
              'قیمت تمام‌شده': r.cost,
              'قیمت اصلی فروش': r.original,
              'قیمت پس از تخفیف': r.sale,
              'سود خالص تخمینی': r.profit,
              'سود هدف': r.required,
              'حداقل قیمت بدون ضرر': r.floor,
              'حداقل فروش پیشنهادی': r.suggested,
              'حداکثر تخفیف مجاز': r.safe,
            }).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd style={{ margin: 0, fontWeight: 700 }}>
                  {v == null
                    ? device && k === 'هزینه حمل'
                      ? 'تجمیعی با هزینه جانبی'
                      : '—'
                    : fmt(v) + ' تومان'}
                </dd>
              </div>
            ))}
          </dl>
          <div>
            حاشیه سود {pct(r.margin)} · سود نسبت به هزینه {pct(r.markup)} · سقف
            تخفیف از مبلغ نهایی {pct(r.maxPercent)}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {onPrice && (
              <button type="button" onClick={() => onPrice(r.floor)}>
                اعمال حداقل قیمت بدون ضرر
              </button>
            )}
            {onPrice && r.suggested && (
              <button type="button" onClick={() => onPrice(r.suggested)}>
                اعمال قیمت با سود پیشنهادی
              </button>
            )}
            {onPrice &&
              onPolicy &&
              Number(r.maxPercent) > 0 &&
              Number(r.maxPercent) < 10000 && (
                <button
                  type="button"
                  onClick={() =>
                    onPolicy({
                      version: 1,
                      mode: 'PERCENT',
                      percent: String(Number(r.maxPercent) / 100),
                    })
                  }
                >
                  اصلاح تخفیف
                </button>
              )}
            {onPolicy && (
              <button
                type="button"
                onClick={() => onPolicy({ version: 1, mode: 'NORMAL' })}
              >
                حذف تخفیف
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
export function ProfitMonitor({ settings = false }) {
  const [draft,update]=useState(null);
  const [data, set] = useState(null),
    [filter, select] = useState(''),
    [row, choose] = useState(null),
    [scope, scopeSet] = useState('global'),
    [message, notify] = useState(''),
    [version, refresh] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    const load = () => fetch('/api/admin/profit', { signal: c.signal, cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then(set)
      .catch(() => { if (!c.signal.aborted) set(null); });
    load();
    window.addEventListener('focus', load);
    window.addEventListener('pricing-updated', load);
    const interval = setInterval(() => { if (!document.hidden && !settings) load(); }, 60000);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', load);
      window.removeEventListener('pricing-updated', load);
      c.abort();
    };
  }, [version, settings]);
  const ctx=useProfit(row?.id);
  if (!data) return null;
  const match = (r, k) =>
    !k || (k.startsWith('ACTIVE_') ? activeRisk(r) === k.slice(7) : k === 'REVIEW' ? r.result.blocked : r.result.state === k);
  const groups = { ACTIVE_UNKNOWN: 'فعال با هزینه یا قیمت نامشخص', ACTIVE_LOSS: 'فعال با زیان فعلی یا زمان‌بندی‌شده', ...labels, REVIEW: 'نیازمند بازبینی قیمت' };
  const rule = data.rules[scope] || {};
  const cost = scope.startsWith('cost:');
  const variant=ctx?.variants?.find(v=>v.id===row?.variant);
  const next=cost&&variant&&draft?forecast(ctx.product,variant,{...ctx,costs:{[variant.id]:{...draft,currency:row.currency,weight:String(variant.weightOverride??ctx.product.weight)}}}):null;
  async function save(e) {
    e.preventDefault();
    const input = Object.fromEntries(new FormData(e.currentTarget));
    const response = await fetch('/api/admin/profit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...input,
        scope,
        verified: input.verified === 'on',
        clear: input.clear === 'on',
        currency: row?.currency,
      }),
    });
    notify(
      response.ok
        ? 'ذخیره شد'
        : 'ثبت انجام نشد. دسترسی و مقادیر را بررسی کنید.',
    );
    if (response.ok) refresh((v) => v + 1);
  }
  return (
    <details
      dir="rtl"
      style={{
        padding: 16,
        lineHeight: 2,
        color: 'var(--admin-white)',
        overflowWrap: 'anywhere',
      }}
    >
      <summary style={{ cursor: 'pointer', fontWeight: 700 }}>
        {settings ? 'تنظیمات سود و جلوگیری از ضرر' : 'پایش سودآوری'} ·{' '}
        {new Set(
          data.records.filter((x) => x.result.blocked).map((x) => x.id),
        ).size.toLocaleString('fa-IR')}{' '}
        مورد نیازمند بازبینی
        {['UNKNOWN', 'LOSS'].map(state => {
          const count = new Set(data.records.filter(x => activeRisk(x) === state).map(x => x.id)).size;
          return count ? <span key={state} style={{display:'block',color:colors[state]}}>
            {count.toLocaleString('fa-IR')} محصول فعال · {state === 'LOSS' ? 'زیان فعلی یا زمان‌بندی‌شده' : 'بهای خرید یا قیمت نیازمند بررسی'}
          </span> : null;
        })}
      </summary>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {Object.entries(groups).map(([k, label]) => (
          <button
            type="button"
            key={k}
            onClick={() => { select(filter === k ? '' : k); if (!settings) choose(null); }}
            aria-pressed={filter === k}
            style={{ color: colors[k.replace(/^ACTIVE_/, '')], padding: 8, outline: filter === k ? '2px solid currentColor' : undefined }}
          >
            {label} ·{' '}
            {new Set(
              data.records.filter((x) => match(x, k)).map((x) => x.id),
            ).size.toLocaleString('fa-IR')}
          </button>
        ))}
      </div>
      <div style={{ maxHeight: 220, overflow: 'auto' }}>
        {data.records
          .filter((x) => match(x, filter))
          .map((x) => (
            <div key={x.variant || x.id}>
              <button
                type="button"
                onClick={() => {
                  choose(x);update(null);
                  scopeSet('product:' + x.id);
                  notify('');
                }}
              >
                {x.name} · {x.sku || x.variant || x.id} ·{' '}
                {labels[x.result.state]}{x.result.scheduled ? " (زمان‌بندی‌شده)" : ""} · {fmt(x.result.profit)}
              </button>
            </div>
          ))}
      </div>
      {row && (
        <ProfitPanel
          title={row.name}
          result={
            data.records.find(
              (x) => x.id === row.id && x.variant === row.variant,
            )?.result
          }
          device={!row.variant}
        />
      )}
      {settings && (
        <>
          <select
            value={scope}
            onChange={(e) => {
              scopeSet(e.target.value);update(null);
              notify('');
            }}
          >
            <option value="global">هدف سراسری</option>
            {row && (
              <option value={'product:' + row.id}>هدف محصول یا دستگاه</option>
            )}
            {row?.category && (
              <option value={'category:' + row.category}>
                هدف دسته {row.category}
              </option>
            )}
            {row?.variant && (
              <option value={'cost:' + row.variant}>
                ثبت هزینه تأییدشده تنوع
              </option>
            )}
          </select>
          <form
            key={scope + version}
            onSubmit={save} onChange={e=>update(Object.fromEntries(new FormData(e.currentTarget)))}
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 12,
              paddingBlock: 14,
            }}
          >
            {Object.entries(
              cost
                ? {
                    purchase:
                      'بهای واقعی خرید ' +
                      (row.currency === 'AED' ? 'درهم' : 'تومان'),
                    shipping: 'حمل واقعی (تومان)',
                    extras: 'سایر هزینه‌های مستقیم (تومان)',
                    feePercent: 'کارمزد پرداخت ٪',
                  }
                : {
                    margin: 'حداقل حاشیه سود ٪',
                    fixed: 'حداقل سود ثابت (تومان)',
                  },
            ).map(([name, label]) => (
              <label key={name}>
                {label}
                <input
                  name={name}
                  required={cost}
                  defaultValue={rule[name] ?? ''}
                  inputMode="decimal"
                  style={{
                    display: 'block',
                    border: '1px solid #98a2b3',
                    padding: 6,
                  }}
                />
              </label>
            ))}
            {cost ? (
              <>
                {row.currency === 'AED' && (
                  <label>
                    معتبر تا (UTC)
                    <input
                      name="until"
                      required
                      placeholder="YYYY-MM-DDTHH:mm:ssZ"
                    />
                  </label>
                )}
                <label>
                  <input name="verified" type="checkbox" required /> تمامی
                  هزینه‌ها و قیمت تأمین‌کننده تأیید شده‌اند
                </label>
              </>
            ) : (
              <>
                <select name="mode" defaultValue={rule.mode}>
                  <option value="WARN">هشدار</option>
                  <option value="BLOCK">مسدودسازی زیر هدف</option>
                </select>
                <label>
                  <input type="checkbox" name="clear" /> حذف هدف و بازگشت به
                  ارث‌بری
                </label>
              </>
            )}
            <button type="submit">ذخیره تنظیمات سود</button>
          </form>
          {next&&<ProfitPanel title="پیش‌نمایش اصلاح هزینه" result={next}/>}
          <span role="status">{message}</span>
        </>
      )}
    </details>
  );
}
