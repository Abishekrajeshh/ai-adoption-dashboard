// Simulated data: 660 employees, 36 months (Jan 2024 to Dec 2026). Seeded, so every load is identical.
const COUNTRIES = {
  'Singapore': ['Asia Pacific', 103.8, 1.35], 'Australia': ['Asia Pacific', 149.1, -33],
  'Japan': ['Asia Pacific', 138.5, 36.2], 'India': ['Asia Pacific', 78.5, 21],
  'United Kingdom': ['Europe', -1.8, 53], 'Germany': ['Europe', 10.4, 51.1], 'Spain': ['Europe', -3.7, 40.2],
  'United Arab Emirates': ['Middle East & Africa', 54.3, 24], 'South Africa': ['Middle East & Africa', 25, -29],
  'United States': ['Americas', -98, 39], 'Canada': ['Americas', -106, 56], 'Brazil': ['Americas', -51, -11]
};

function simulate() {
  let s = 20261;
  const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const norm = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const pick = o => { const k = Object.keys(o); let r = rnd() * k.reduce((a, x) => a + o[x], 0); for (const x of k) if ((r -= o[x]) < 0) return x; return k[0]; };
  const depts = { 'Engineering': 17, 'Data & Analytics': 13, 'Operations': 13, 'Sales': 14, 'Finance': 12, 'Marketing': 11, 'Customer Success': 11, 'HR': 9 };
  const lift = { 'Engineering': 1.5, 'Data & Analytics': 1.35, 'Operations': .8, 'Sales': .9, 'Finance': .85, 'Marketing': 1.1, 'Customer Success': 1, 'HR': .7 };
  const where = { 'Singapore': 10, 'Australia': 9, 'Japan': 9, 'India': 11, 'United Kingdom': 11, 'Germany': 8, 'Spain': 6, 'United Arab Emirates': 6, 'South Africa': 5, 'United States': 14, 'Canada': 6, 'Brazil': 5 };
  const levels = { 'Individual contributor': 62, 'Manager': 24, 'Director': 10, 'Executive': 4 };
  const plats = { 'ChatGPT': 30, 'Microsoft Copilot': 25, 'Cursor': 14, 'Claude': 13, 'Gemini': 10, 'Perplexity': 8 };
  const season = [.95, .98, 1.03, 1.08, 1.02, 1.06, .96, .9, 1.04, 1.12, 1.1, .86];
  const emps = [], rows = [];
  for (let i = 0; i < 660; i++) {
    const dept = pick(depts), country = pick(where);
    emps.push({ id: 'E-' + String(1001 + i), dept, country, region: COUNTRIES[country][0], level: pick(levels) });
    const start = rnd() < .05 ? 99 : Math.floor(rnd() * 42) - 6, habit = Math.min(.97, .72 + rnd() * .3);
    const heavy = Math.exp(norm() * .7) * lift[dept], mood = 3.45 + (lift[dept] - 1) * .9 + norm() * .55;
    let plat = pick(plats); const swap = rnd() < .22 ? 8 + Math.floor(rnd() * 26) : -1;
    for (let m = 0; m < 36; m++) {
      if (m === swap) plat = pick(plats);
      if (m < start || rnd() > habit * Math.min(1, .93 + season[m % 12] * .07)) continue;
      const pr = Math.max(1, Math.round(118 * heavy * season[m % 12] * (1 + m * .026) * Math.exp(norm() * .25)));
      const tk = Math.round(pr * (820 + rnd() * 500));
      const sp = Math.round((15 + tk * 0.000062) * 100) / 100;
      const sat = rnd() < .38 ? Math.max(1, Math.min(5, Math.round(mood + m * .012 + norm() * .7))) : 0;
      rows.push({ m, e: i, p: plat, pr, tk, sp, sat });
    }
  }
  const months = Array.from({ length: 36 }, (_, i) => 2024 * 12 + i);
  return { emps, rows, months, budget: 27, simulated: true };
}

// Reads pasted CSV. Throws an Error with a readable message when it can't be used.
const COLS = ['month', 'employee', 'department', 'region', 'country', 'level', 'platform', 'prompts', 'tokens', 'spend', 'satisfaction'];
function parseCSV(text) {
  const recs = []; let rec = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',' || c === '\t') { rec.push(cell); cell = ''; }
    else if (c === '\n') { rec.push(cell); recs.push(rec); rec = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  rec.push(cell); recs.push(rec);
  const body = recs.filter(r => r.some(c => c.trim()));
  if (body.length < 2) throw Error('Paste a header row and at least one data row.');
  const head = body.shift().map(h => h.trim().toLowerCase()), at = Object.fromEntries(COLS.map(c => [c, head.indexOf(c)]));
  const missing = ['month', 'employee', 'department', 'platform', 'prompts', 'spend'].filter(c => at[c] < 0);
  if (missing.length) throw Error('Missing column: ' + missing.join(', ') + '.');
  const emps = [], idx = new Map(), rows = [];
  body.forEach((r, n) => {
    const g = c => at[c] < 0 ? '' : (r[at[c]] || '').trim();
    const num = c => { const v = Number(g(c).replace(/[$,\s]/g, '') || 0); if (!isFinite(v) || v < 0) throw Error(`Row ${n + 2}: ${c} is not a positive number.`); return v; };
    const mm = g('month').match(/^(\d{4})-(\d{1,2})/);
    if (!mm || +mm[2] < 1 || +mm[2] > 12) throw Error(`Row ${n + 2}: write month as YYYY-MM.`);
    const id = g('employee'); if (!id) throw Error(`Row ${n + 2}: employee is empty.`);
    if (!idx.has(id)) {
      const country = g('country') || 'Not given';
      idx.set(id, emps.length);
      emps.push({ id, dept: g('department') || 'Not given', country, region: g('region') || (Object.hasOwn(COUNTRIES, country) ? COUNTRIES[country][0] : 'Not given'), level: g('level') || 'Not given' });
    }
    const sat = num('satisfaction'); if (sat > 5) throw Error(`Row ${n + 2}: satisfaction runs from 1 to 5.`);
    rows.push({ m: mm[1] * 12 + +mm[2] - 1, e: idx.get(id), p: g('platform') || 'Not given', pr: num('prompts'), tk: num('tokens'), sp: num('spend'), sat: Math.round(sat) });
  });
  let lo = Infinity, hi = -Infinity; for (const r of rows) { lo = Math.min(lo, r.m); hi = Math.max(hi, r.m); }
  if (hi - lo > 240) throw Error('The months span more than 20 years. Check the month column.');
  for (const r of rows) r.m -= lo;
  // A row with 0 prompts counts toward headcount, not toward active users.
  return { emps, rows: rows.filter(r => r.pr > 0), months: Array.from({ length: hi - lo + 1 }, (_, i) => lo + i), budget: null, simulated: false };
}
