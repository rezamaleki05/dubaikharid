export function timeInZone(iso, zone) {
  if (!iso) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(iso));
  const p=Object.fromEntries(parts.map(x=>[x.type,x.value])); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
export function zonedInputToUtc(local, zone) {
  if (!local) return null;
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(local)) throw new Error('زمان تخفیف معتبر نیست.');
  const target = Date.parse(local + ':00Z'); if (!Number.isFinite(target)) throw new Error('زمان تخفیف معتبر نیست.');
  const offsets = new Set([-24,0,24].map(hours=>{const t=target+hours*3600000;return Date.parse(timeInZone(new Date(t).toISOString(),zone)+':00Z')-t;}));
  const matches=[...offsets].map(offset=>new Date(target-offset).toISOString()).filter(iso=>timeInZone(iso,zone)===local);
  if(matches.length!==1)throw new Error('این زمان در منطقه زمانی انتخابی ناموجود یا دوپهلو است؛ زمان دیگری انتخاب کنید.');
  return matches[0];
}
