// 5-field cron (minute hour day-of-month month day-of-week) evaluated in an IANA time zone via Intl.
// Supports *, lists (1,3), ranges (1-5), steps (*/15, 1-30/5), month/day names (jan, mon), dow 0 or 7 = Sunday.

const NAMES = {
  month: { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 },
  dow: { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 },
};
const FIELDS = [
  { key: 'minute', min: 0, max: 59 },
  { key: 'hour', min: 0, max: 23 },
  { key: 'dom', min: 1, max: 31 },
  { key: 'month', min: 1, max: 12, names: NAMES.month },
  { key: 'dow', min: 0, max: 7, names: NAMES.dow },
];

function parseField(src, f) {
  const set = new Set();
  for (const part of src.toLowerCase().split(',')) {
    const [rangeStr, stepStr] = part.split('/');
    const step = stepStr === undefined ? 1 : Number(stepStr);
    if (!Number.isInteger(step) || step < 1) throw new Error(`Bad step in "${part}"`);
    let lo, hi;
    if (rangeStr === '*') { lo = f.min; hi = f.max; }
    else {
      const [a, b] = rangeStr.split('-');
      const val = (s) => {
        if (f.names && s in f.names) return f.names[s];
        const n = Number(s);
        if (!/^\d+$/.test(s) || n < f.min || n > f.max) throw new Error(`"${s}" is out of range for ${f.key}`);
        return n;
      };
      lo = val(a);
      hi = b === undefined ? (stepStr === undefined ? lo : f.max) : val(b);
      if (hi < lo) throw new Error(`Bad range "${rangeStr}"`);
    }
    for (let v = lo; v <= hi; v += step) set.add(f.key === 'dow' && v === 7 ? 0 : v);
  }
  return set;
}

export function parseCron(expr) {
  const parts = String(expr || '').trim().split(/\s+/);
  if (parts.length !== 5) throw new Error('Cron needs 5 fields: minute hour day-of-month month day-of-week');
  const out = {};
  FIELDS.forEach((f, i) => { out[f.key] = parseField(parts[i], f); });
  out.domAny = parts[2] === '*';
  out.dowAny = parts[4] === '*';
  return out;
}

export function isValidCron(expr) { try { parseCron(expr); return true; } catch { return false; } }

export function isValidTimeZone(tz) {
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; }
}

const fmtCache = new Map();
/** Wall-clock parts of a Date in a time zone. */
export function zonedParts(date, tz) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short' });
    fmtCache.set(tz, f);
  }
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]));
  return { year: +p.year, month: +p.month, day: +p.day, hour: +p.hour % 24, minute: +p.minute, dow: NAMES.dow[p.weekday.toLowerCase().slice(0, 3)] };
}

/**
 * Next time strictly after `from` that matches `cron` in time zone `tz`. Returns a Date (or null if none within ~4 years).
 * Walks forward minute by minute, skipping whole days/hours that cannot match.
 */
export function nextRun(cron, tz = 'UTC', from = new Date()) {
  const c = typeof cron === 'string' ? parseCron(cron) : cron;
  const zone = tz && isValidTimeZone(tz) ? tz : 'UTC';
  let t = Math.floor(from.getTime() / 60000) * 60000 + 60000; // next whole minute
  const limit = t + 4 * 366 * 864e5;
  while (t < limit) {
    const p = zonedParts(new Date(t), zone);
    const domOk = c.dom.has(p.day);
    const dowOk = c.dow.has(p.dow);
    // Standard cron: when both day fields are restricted, either may match.
    const dayOk = c.domAny && c.dowAny ? true : c.domAny ? dowOk : c.dowAny ? domOk : domOk || dowOk;
    if (!c.month.has(p.month) || !dayOk) { t += ((23 - p.hour) * 60 + (60 - p.minute)) * 60000; continue; }
    if (!c.hour.has(p.hour)) { t += (60 - p.minute) * 60000; continue; }
    if (!c.minute.has(p.minute)) { t += 60000; continue; }
    return new Date(t);
  }
  return null;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const clock = (h, m) => `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
function ordinal(n) {
  if (n % 100 >= 11 && n % 100 <= 13) return `${n}th`;
  return `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'}`;
}

/** Builds a cron string from the New Schedule dialog's frequency fields. */
export function cronFromFrequency({ freq = 'weekly', hour = 9, minute = 0, weekday = 1, monthday = 1, cron } = {}) {
  switch (freq) {
    case 'hourly': return `${minute} * * * *`;
    case 'daily': return `${minute} ${hour} * * *`;
    case 'weekdays': return `${minute} ${hour} * * 1-5`;
    case 'weekly': return `${minute} ${hour} * * ${weekday}`;
    case 'monthly': return `${minute} ${hour} ${monthday} * *`;
    case 'custom': return String(cron || '').trim();
    default: throw new Error(`Unknown frequency "${freq}"`);
  }
}

/** Short English description: "Every Wednesday at 9am". Falls back to the raw expression. */
export function describeCron(expr) {
  const parts = String(expr || '').trim().split(/\s+/);
  if (parts.length !== 5) return expr;
  const [mi, h, dom, mon, dow] = parts;
  const num = (s) => (/^\d+$/.test(s) ? Number(s) : null);
  const m = num(mi), hr = num(h);
  if (m !== null && h === '*' && dom === '*' && mon === '*' && dow === '*') return m === 0 ? 'Every hour' : `Every hour at :${String(m).padStart(2, '0')}`;
  if (m === null || hr === null || mon !== '*') return `Cron ${expr}`;
  const at = `at ${clock(hr, m)}`;
  if (dom === '*' && dow === '*') return `Every day ${at}`;
  if (dom === '*' && dow === '1-5') return `Every weekday ${at}`;
  if (dom === '*' && num(dow) !== null) return `Every ${DAY_NAMES[num(dow) % 7]} ${at}`;
  if (dow === '*' && num(dom) !== null) return `Monthly on the ${ordinal(num(dom))} ${at}`;
  return `Cron ${expr}`;
}
