{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const short = (n, d = 1) => n >= 1e9 ? (n / 1e9).toFixed(d) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(d) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(n >= 1e5 ? 0 : d) + 'K' : Math.round(n).toLocaleString('en-US');
const usd = n => '$' + short(n), usd2 = n => '$' + n.toFixed(2), one = n => n.toFixed(1), pct = n => (n * 100).toFixed(1) + '%';
const METRICS = { users: ['Active users', short], pr: ['Prompts', short], tk: ['Tokens', short], sp: ['AI spend', usd] };
const PAGES = { overview: 'Executive overview', usage: 'Usage and cost', satisfaction: 'User satisfaction', employees: 'Employee analysis' };
const FILTERS = { dept: 'dept', region: 'region', country: 'country', plat: null, level: 'level' };
const fresh = () => ({ end: null, len: 12, dept: '', region: '', country: '', plat: '', level: '', metric: 'users', grain: 'month', sort: 'pr', dir: -1, limit: 25, q: '' });

let D = simulate(), S = fresh(), rot = [-55, -18], land = Object.fromEntries(LAND.map(x => [x.kind, x.shape])), rows = [], page = 'overview', geo = [];

const label = (i, y = true) => { const a = D.months[i]; return MON[a % 12] + (y ? ' ' + Math.floor(a / 12) : ''); };
const last = () => D.months.length - 1;
const minEnd = () => Math.min(last(), Math.max(23, last() - 12));
const uniq = a => [...new Set(a)].sort();

/* ---------- aggregation ---------- */
const agg = (list, a, b, key) => {           // totals for months a..b, optionally grouped by key(row)
  const out = new Map(), blank = () => ({ set: new Set(), pr: 0, tk: 0, sp: 0, s: 0, n: 0, hi: 0 });
  for (const r of list) {
    if (r.m < a || r.m > b) continue;
    const k = key ? key(r) : 0; let o = out.get(k); if (!o) out.set(k, o = blank());
    o.set.add(r.e); o.pr += r.pr; o.tk += r.tk; o.sp += r.sp; if (r.sat) { o.s += r.sat; o.n++; if (r.sat > 3) o.hi++; }
  }
  for (const o of out.values()) o.users = o.set.size;
  return key ? out : out.get(0) || { ...blank(), users: 0 };
};
const matchEmp = e => ['dept', 'region', 'country', 'level'].every(k => !S[k] || e[k] === S[k]);
const change = (a, b) => b ? a / b - 1 : null;
const signed = d => Math.abs(d) < .005 ? '0%' : (d >= 0 ? '+' : '−') + Math.abs(d * 100).toFixed(0) + '%';
// goodUp: 1 = up is good, -1 = up is bad, 0 = neutral
const delta = (d, goodUp = 1) => d == null ? '<span class="pill">New</span>' : `<span class="pill ${Math.abs(d) < .005 || !goodUp ? '' : d * goodUp > 0 ? 'good' : 'bad'}">${signed(d)}</span>`;

/* ---------- tooltip ---------- */
const tip = $('tip');
const showTip = (x, y, head, text) => {
  tip.replaceChildren(Object.assign(document.createElement('b'), { textContent: head }), text); tip.hidden = false;
  const r = tip.getBoundingClientRect();
  tip.style.transform = `translate(${Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2))}px,${y - r.height - 14 < 4 ? y + 18 : y - r.height - 14}px)`;
};
const hideTip = () => tip.hidden = true;
document.addEventListener('pointermove', e => { const t = e.target.closest?.('[data-tip]'); if (t) { const [h, ...b] = t.dataset.tip.split('|'); showTip(e.clientX, e.clientY, h, b.join('|')); } else if (!e.target.closest?.('.plot')) hideTip(); });
addEventListener('scroll', hideTip, true);

/* ---------- charts ---------- */
const niceStep = max => { const p = 10 ** Math.floor(Math.log10(max / 4 || 1)), n = max / 4 / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
const dataTable = (h, labels, vals, f) => `<details class="tbl"><summary>View as table</summary><div><table><tr><th>Period</th><th>${esc(h)}</th></tr>${labels.map((l, i) => `<tr><td>${esc(l)}</td><td>${vals[i] == null ? 'None' : f(vals[i])}</td></tr>`).join('')}</table></div></details>`;

function timeChart(el, { name, labels, ticks, vals, fmt, ref, refName, lo = 0, hi, columns }) {
  const open = el.querySelector('details')?.open, W = el.clientWidth, H = 300, L = 48, R = 14, T = 26, B = 28;
  let step, top;
  if (hi) { step = 1; top = hi; } else { const mx = Math.max(...vals, ref || 0, 1); step = niceStep(mx); top = Math.ceil(mx / step) * step; }
  const n = vals.length, bw = (W - L - R) / n;
  const x = i => columns ? L + bw * (i + .5) : n === 1 ? (L + W - R) / 2 : L + 6 + (W - L - R - 12) * i / (n - 1);
  const y = v => H - B - (v - lo) / (top - lo) * (H - T - B);
  let g = '';
  for (let v = lo; v <= top + step / 1e3; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v).replace(/\.0(?=\D|$)/, '')}</text>`;
  const every = Math.ceil(n * 74 / (W - L - R));
  ticks.forEach((t, i) => { if ((n - 1 - i) % every === 0) g += `<text x="${x(i)}" y="${H - 6}" text-anchor="${i === n - 1 && !columns && n > 1 ? 'end' : 'middle'}">${esc(t)}</text>`; });
  const pts = vals.map((v, i) => v == null ? null : [x(i), y(v)]);
  if (columns) {
    const w = Math.min(24, bw - 2);
    pts.forEach((p, i) => { const h = H - B - p[1], r = Math.min(4, h); if (h > 0) g += `<path d="M${p[0] - w / 2} ${H - B}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}z" fill="var(--data)"/>`; });
  } else {
    const live = pts.filter(Boolean), d = live.map(p => p.join()).join('L');
    if (live.length > 1) g += `<path d="M${d}L${live.at(-1)[0]} ${H - B}L${live[0][0]} ${H - B}z" fill="var(--data)" opacity=".14"/><path d="M${d}" fill="none" stroke="var(--data)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  }
  if (ref) g += `<line x1="${L}" x2="${W - R}" y1="${y(ref)}" y2="${y(ref)}" stroke="var(--mute)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${L + 6}" y="${y(ref) - 8}" class="v" stroke="var(--card)" stroke-width="4" paint-order="stroke">${refName} ${fmt(ref)}</text>`;
  const end = pts.at(-1);
  if (end && !columns) g += `<circle cx="${end[0]}" cy="${end[1]}" r="5" fill="var(--data)" stroke="var(--card)" stroke-width="2"/>`;
  el.innerHTML = `<svg class="plot" height="${H}" viewBox="0 0 ${W} ${H}" tabindex="0" role="img" aria-label="${esc(name)}, ${esc(labels[0])} to ${esc(labels.at(-1))}. Use the arrow keys to read values.">${g}<g class="cur" visibility="hidden"><line y1="${T}" y2="${H - B}" stroke="var(--mute)"/><circle r="5" fill="var(--data)" stroke="var(--card)" stroke-width="2"/></g></svg>${dataTable(name, labels, vals, fmt)}`;
  el.querySelector('details').open = !!open;
  const svg = el.querySelector('svg'), cur = svg.querySelector('.cur'); let at = n - 1;
  const go = i => {
    at = Math.max(0, Math.min(n - 1, i)); if (!pts[at]) return off();
    const b = svg.getBoundingClientRect(), [px, py] = pts[at];
    cur.setAttribute('visibility', columns ? 'hidden' : 'visible'); cur.children[0].setAttribute('x1', px); cur.children[0].setAttribute('x2', px); cur.children[1].setAttribute('cx', px); cur.children[1].setAttribute('cy', py);
    showTip(b.left + px, b.top + py, labels[at], `${fmt(vals[at])} ${ref ? `· ${refName.toLowerCase()} ${fmt(ref)}` : ''}`);
  };
  const off = () => { cur.setAttribute('visibility', 'hidden'); hideTip(); };
  svg.onpointermove = svg.onpointerdown = e => { const px = e.clientX - svg.getBoundingClientRect().left; let b = 0; for (let i = 1; i < n; i++) if (Math.abs(x(i) - px) < Math.abs(x(b) - px)) b = i; go(b); };
  svg.onpointerleave = svg.onblur = off;
  svg.onkeydown = e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); go(at + (e.key === 'ArrowLeft' ? -1 : 1)); } };
}

// items: [name, value, delta?]; filter: state key set on click
function bars(el, items, fmt, { max, filter, deltas, goodUp = 1 } = {}) {
  const top = max || Math.max(...items.map(i => i[1]), 1), tag = filter ? 'button' : 'div';
  el.innerHTML = items.map(([n, v, d]) => `<${tag} class="bar ${deltas ? '' : 'nod'}" ${filter ? `type="button" data-set="${filter}" data-val="${esc(n)}"` : ''}><span>${esc(n)}</span><i><b style="width:${v / top * 100}%"></b></i><span>${fmt(v)}</span>${deltas ? delta(d, goodUp) : ''}</${tag}>`).join('') || '<small>No data for these filters.</small>';
}

function radar(el, items, name, fmt) {
  const W = el.clientWidth, H = 330, n = items.length, cx = W / 2, cy = H / 2, R = Math.min(105, W / 2 - 78), top = Math.max(...items.map(i => i[1]), 1);
  if (n < 3) { bars(el, items, fmt); return; }
  const p = (i, r) => { const a = i / n * 2 * Math.PI - Math.PI / 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
  let g = [.25, .5, .75, 1].map(k => `<polygon points="${items.map((_, i) => p(i, R * k)).join(' ')}" fill="none" stroke="var(--line)"/>`).join('');
  g += items.map((_, i) => { const q = p(i, R); return `<line x1="${cx}" y1="${cy}" x2="${q[0]}" y2="${q[1]}" stroke="var(--line)"/>`; }).join('');
  g += `<polygon points="${items.map((d, i) => p(i, R * d[1] / top)).join(' ')}" fill="var(--data)" fill-opacity=".22" stroke="var(--data)" stroke-width="2" stroke-linejoin="round"/>`;
  items.forEach((d, i) => {
    const q = p(i, R * d[1] / top), t = p(i, R + 14), c = Math.cos(i / n * 2 * Math.PI - Math.PI / 2), s = Math.sin(i / n * 2 * Math.PI - Math.PI / 2);
    const an = Math.abs(c) < .2 ? 'middle' : c > 0 ? 'start' : 'end', ty = t[1] + (s < -.9 ? -16 : s > .9 ? 12 : -4), words = d[0].replace('Microsoft ', W < 400 ? 'MS ' : 'Microsoft ');
    g += `<circle cx="${q[0]}" cy="${q[1]}" r="5" fill="var(--data)" stroke="var(--card)" stroke-width="2"/><circle cx="${q[0]}" cy="${q[1]}" r="16" fill="transparent" data-tip="${esc(d[0])}|${fmt(d[1])} ${name.toLowerCase()}"/><text x="${t[0]}" y="${ty}" text-anchor="${an}">${esc(words)}</text><text class="v" x="${t[0]}" y="${ty + 17}" text-anchor="${an}">${fmt(d[1])}</text>`;
  });
  el.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(name)} by platform: ${items.map(d => esc(d[0]) + ' ' + fmt(d[1])).join(', ')}">${g}</svg>`;
}

function globe() {
  const el = $('c-globe'); if (!window.d3?.geoOrthographic) { el.textContent = ''; return; }
  const sz = el.clientWidth || 260, pr = d3.geoOrthographic().fitExtent([[6, 6], [sz - 6, sz - 6]], { type: 'Sphere' }).rotate(rot), path = d3.geoPath(pr);
  const [, fmt] = METRICS[S.metric], top = Math.max(...geo.map(g => g[1]), 1);
  let g = `<path d="${path({ type: 'Sphere' })}" fill="var(--track)" stroke="var(--line)"/><path d="${path(d3.geoGraticule10())}" fill="none" stroke="var(--line)" stroke-width=".6"/>`;
  if (land) g += `<path d="${path(land.land) || ''}" fill="var(--card)" stroke="var(--mute)" stroke-width=".7"/><path d="${path(land.borders) || ''}" fill="none" stroke="var(--mute)" stroke-width=".4" opacity=".7"/>`;
  for (const [n, v] of geo) {
    const c = Object.hasOwn(COUNTRIES, n) && COUNTRIES[n].slice(1); if (!c || d3.geoDistance(c, [-rot[0], -rot[1]]) > 1.5) continue;
    const [x, y] = pr(c); g += `<circle cx="${x}" cy="${y}" r="${5 + 13 * Math.sqrt(v / top)}" fill="var(--data)" fill-opacity=".72" stroke="var(--card)" stroke-width="2" data-tip="${esc(n)}|${fmt(v)} ${METRICS[S.metric][0].toLowerCase()}"/>`;
  }
  let svg = el.querySelector('svg');
  if (!svg) { el.innerHTML = '<svg role="img" aria-label="Globe with a circle for each country, sized by the selected measure. The list beside it gives the values."></svg>'; svg = el.firstChild; dragGlobe(svg); }
  svg.setAttribute('viewBox', `0 0 ${sz} ${sz}`); svg.innerHTML = g;
}
function dragGlobe(svg) {
  let from = null, queued = false;
  svg.onpointerdown = e => { from = [e.clientX, e.clientY, ...rot]; svg.setPointerCapture(e.pointerId); };
  svg.onpointermove = e => { if (!from) return; const k = 180 / svg.clientWidth; rot = [from[2] + (e.clientX - from[0]) * k, Math.max(-70, Math.min(70, from[3] - (e.clientY - from[1]) * k))]; if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; globe(); }); } };
  svg.onpointerup = svg.onpointercancel = () => from = null;
}

const spark = v => { if (v.length < 2) return '<span></span>'; const a = Math.min(...v), b = Math.max(...v), p = v.map((n, i) => [i / (v.length - 1) * 82 + 2, 30 - (b > a ? (n - a) / (b - a) : .5) * 26]); return `<svg viewBox="0 0 86 34" aria-hidden="true"><path d="M${p.join('L')}" fill="none" stroke="var(--data)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${p.at(-1)[0]}" cy="${p.at(-1)[1]}" r="4" fill="var(--data)" stroke="var(--card)" stroke-width="2"/></svg>`; };
const kpi = (n, v, d, goodUp, tr, tag = '') => `<div class="kpi"><h3>${n}${tag}</h3><strong>${v}</strong>${spark(tr)}<p>${d === undefined ? 'No earlier data to compare' : delta(d, goodUp) + ' vs prior period'}</p></div>`;

/* ---------- render ---------- */
function render() {
  if (S.end == null || S.end > last() || S.end < minEnd()) S.end = last();
  fillFilters();
  const len = Math.min(+S.len, S.end + 1), b = S.end, a = b - len + 1, hasPrior = a - len >= 0;
  const emps = D.emps.filter(matchEmp), ok = D.emps.map(matchEmp);
  rows = D.rows.filter(r => ok[r.e] && (!S.plat || r.p === S.plat));
  const now = agg(rows, a, b), old = hasPrior ? agg(rows, a - len, a - 1) : null, heads = emps.length;
  const idx = Array.from({ length: len }, (_, i) => a + i), mon = agg(rows, a, b, r => r.m), at = i => mon.get(i) || { users: 0, pr: 0, tk: 0, sp: 0, s: 0, n: 0, hi: 0, set: new Set() };
  const labels = idx.map(i => label(i)), ticks = idx.map(i => label(i, false) + ' ’' + String(Math.floor(D.months[i] / 12)).slice(2));
  const budget = D.budget && !S.plat ? D.budget * heads : null;
  const d = f => old ? change(f(now), f(old)) : undefined;
  $('title').textContent = PAGES[page]; $('range').textContent = len === 1 ? label(b) : `${label(a)} – ${label(b)}`;
  $('empty').hidden = now.users > 0;
  for (const p in PAGES) $('v-' + p).hidden = p !== page || !now.users;
  document.querySelectorAll('nav a').forEach(x => x.hash === '#' + page ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'));
  $('finding').textContent = now.users ? ({ satisfaction: satFinding, employees: empFinding }[page] || finding)(now, old, heads, budget, len, a, b) : '';
  if (!now.users) return;
  ({ overview, usage, satisfaction, employees })[page]();

  function overview() {
    const over = budget && now.sp > budget * len, tag = budget ? ` <span class="pill ${over ? 'bad' : 'good'}">${over ? 'Over' : 'Under'} budget</span>` : '';
    $('k-overview').innerHTML = kpi('Active users', short(now.users), d(o => o.users), 1, idx.map(i => at(i).users)) + kpi('Adoption rate', pct(now.users / heads), d(o => o.users / heads), 1, idx.map(i => at(i).users / heads)) + kpi('Prompts', short(now.pr), d(o => o.pr), 1, idx.map(i => at(i).pr)) + kpi('AI spend', usd(now.sp), d(o => o.sp), 0, idx.map(i => at(i).sp), tag);
    const [name, fmt] = METRICS[S.metric], val = o => o[S.metric];
    seg('metric', Object.entries(METRICS).map(([k, v]) => [k, v[0]]), S.metric); seg('grain', [['month', 'Month'], ['quarter', 'Quarter']], S.grain);
    $('t-trend').textContent = name + ' over time';
    let tl = labels, tt = ticks, tv = idx.map(i => val(at(i)));
    if (S.grain === 'quarter') {
      const q = []; for (let e = b; e - 2 >= a; e -= 3) q.unshift(e);
      tv = q.map(e => val(agg(rows, e - 2, e))); tl = q.map(e => `${label(e - 2, false)}–${label(e)}`); tt = q.map(e => `${label(e - 2, false)}–${label(e, false)}`);
    }
    if (!tv.length) { tv = [val(now)]; tl = tt = [label(b)]; }
    timeChart($('c-trend'), { name, labels: tl, ticks: tt, vals: tv, fmt, ref: tv.length > 1 ? tv.reduce((x, y) => x + y, 0) / tv.length : 0, refName: 'Average' });
    const group = key => { const n = agg(rows, a, b, key), o = hasPrior ? agg(rows, a - len, a - 1, key) : new Map(); return [...n].map(([k, v]) => [k, val(v), hasPrior ? change(val(v), o.has(k) ? val(o.get(k)) : 0) : null]).sort((x, y) => y[1] - x[1]); };
    // Fixed platform order, so the shape is comparable between filters
    const pm = agg(rows, a, b, r => r.p); radar($('c-radar'), uniq(D.rows.map(r => r.p)).filter(p => !S.plat || p === S.plat).map(p => [p, pm.has(p) ? val(pm.get(p)) : 0]), name, fmt);
    bars($('c-dept'), group(r => D.emps[r.e].dept), fmt, { filter: 'dept', deltas: hasPrior, goodUp: S.metric === 'sp' ? 0 : 1 });
    geo = group(r => D.emps[r.e].country); globe();
    $('c-country').innerHTML = geo.slice(0, 6).map(([n, v]) => `<button type="button" data-spin="${esc(n)}"><span>${esc(n)}</span><span class="pill">${fmt(v)}</span></button>`).join('');
  }

  function usage() {
    const um = o => o.sp / Math.max(1, o.users), userMonths = (x, y) => { let t = 0; for (const o of agg(rows, x, y, r => r.m).values()) t += o.users; return Math.max(1, t); };
    const cpu = now.sp / userMonths(a, b), cpuOld = old && old.sp / userMonths(a - len, a - 1);
    $('k-usage').innerHTML = kpi('AI spend', usd(now.sp), d(o => o.sp), 0, idx.map(i => at(i).sp)) + kpi('Spend per active user, monthly', usd2(cpu), old ? change(cpu, cpuOld) : undefined, -1, idx.map(i => um(at(i)))) + kpi('Spend per 1,000 prompts', usd2(now.sp / now.pr * 1e3), d(o => o.pr ? o.sp / o.pr : 0), -1, idx.map(i => at(i).pr ? at(i).sp / at(i).pr : 0)) + kpi('Tokens', short(now.tk), d(o => o.tk), 1, idx.map(i => at(i).tk));
    timeChart($('c-spend'), { name: 'AI spend', labels, ticks, vals: idx.map(i => at(i).sp), fmt: usd, ref: budget, refName: 'Budget', columns: true });
    bars($('c-pspend'), [...agg(rows, a, b, r => r.p)].map(([k, v]) => [k, v.sp]).sort((x, y) => y[1] - x[1]), usd, { filter: 'plat' });
    const cells = agg(rows, a, b, r => D.emps[r.e].dept + '\u0000' + r.m), deps = uniq(rows.map(r => D.emps[r.e].dept)), v = (p, i) => { const o = cells.get(p + '\u0000' + i); return o ? o.pr / o.users : null; };
    const all = deps.flatMap(p => idx.map(i => v(p, i))).filter(x => x != null), lo = Math.min(...all), hi = Math.max(...all);
    $('c-heat').innerHTML = `<table class="heat"><thead><tr><th class="l">Department</th>${ticks.map(t => `<th style="text-align:center">${t}</th>`).join('')}</tr></thead><tbody>${deps.map(p => `<tr><th class="l">${esc(p)}</th>${idx.map((i, j) => { const x = v(p, i); return x == null ? '<td>–</td>' : `<td style="background:color-mix(in oklab,var(--heat,var(--hot)) ${(8 + 47 * (hi > lo ? (x - lo) / (hi - lo) : 0)).toFixed(0)}%,var(--card))" data-tip="${esc(p)}, ${labels[j]}|${Math.round(x)} prompts per active user">${Math.round(x)}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
  }

  function satisfaction() {
    const avg = o => o.n ? o.s / o.n : 0, um = [...mon.values()].reduce((t, o) => t + o.users, 0), oldUm = old ? [...agg(rows, a - len, a - 1, r => r.m).values()].reduce((t, o) => t + o.users, 0) : 0;
    $('k-satisfaction').innerHTML = kpi('Average rating', now.n ? one(avg(now)) + ' of 5' : 'None', d(avg), 1, idx.map(i => avg(at(i)))) + kpi('Rated 4 or 5', now.n ? pct(now.hi / now.n) : 'None', d(o => o.n ? o.hi / o.n : 0), 1, idx.map(i => at(i).n ? at(i).hi / at(i).n : 0)) + kpi('Responses', short(now.n), d(o => o.n), 1, idx.map(i => at(i).n)) + kpi('Monthly response rate', pct(now.n / um), old ? change(now.n / um, oldUm ? old.n / oldUm : 0) : undefined, 1, idx.map(i => at(i).users ? at(i).n / at(i).users : 0));
    timeChart($('c-sat'), { name: 'Average rating', labels, ticks, vals: idx.map(i => at(i).n ? avg(at(i)) : null), fmt: one, lo: 1, hi: 5, ref: now.n ? avg(now) : 0, refName: 'Average' });
    const dist = [0, 0, 0, 0, 0]; for (const r of rows) if (r.sat && r.m >= a && r.m <= b) dist[r.sat - 1]++;
    bars($('c-dist'), ['1, very poor', '2, poor', '3, fine', '4, good', '5, excellent'].map((l, i) => [l, dist[i]]).reverse(), short);
    const by = k => [...agg(rows, a, b, r => D.emps[r.e][k])].filter(x => x[1].n).map(([n, o]) => [n, avg(o)]).sort((x, y) => y[1] - x[1]);
    bars($('c-sdept'), by('dept'), one, { max: 5, filter: 'dept' }); bars($('c-slevel'), by('level'), one, { max: 5, filter: 'level' });
  }

  function employees() {
    const per = agg(rows, a, b, r => r.e), platOf = new Map(), latest = new Map();
    for (const r of rows) if (r.m >= a && r.m <= b && !(latest.get(r.e) > r.m)) { latest.set(r.e, r.m); platOf.set(r.e, r.p); }
    const list = D.emps.map((e, i) => ({ ...e, i })).filter(matchEmp).map(e => { const o = per.get(e.i); return { ...e, plat: platOf.get(e.i) || 'None', pr: o?.pr || 0, sp: o?.sp || 0, sat: o?.n ? o.s / o.n : null }; });
    const tiers = [['Power', '300 or more', 'var(--t1)', 0], ['Regular', '100 to 299', 'var(--t2)', 0], ['Light', 'under 100', 'var(--t3)', 0], ['Inactive', 'none', 'var(--track)', 0]];
    for (const e of list) { const m = e.pr / len; tiers[m >= 300 ? 0 : m >= 100 ? 1 : m > 0 ? 2 : 3][3]++; }
    const dark = matchMedia('(prefers-color-scheme:dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark', W = $('c-tiers').clientWidth;
    $('c-tiers').innerHTML = `<div class="tiers">${tiers.filter(t => t[3]).map(t => { const s = t[3] / list.length, ink = t[0] === 'Inactive' ? 'var(--ink)' : t[0] === (dark ? 'Power' : 'Light') ? '#1b0d06' : '#fff'; return `<div style="flex:${t[3]} 1 0;background:${t[2]};color:${ink};${s * W < 56 ? 'padding:0' : ''}" data-tip="${t[0]}|${t[3]} people, ${pct(s)}">${s * W < 56 ? '' : (s * 100).toFixed(0) + '%'}</div>`; }).join('')}</div><div class="keys">${tiers.map(t => `<span><i style="background:${t[2]}"></i>${t[0]} <small>${t[1]}: ${t[3]} people</small></span>`).join('')}</div>`;
    const q = S.q.trim().toLowerCase(), cols = [['id', 'Employee', 1], ['dept', 'Department', 1], ['country', 'Country', 1], ['level', 'Job level', 1], ['plat', 'Latest platform', 1], ['pr', 'Prompts'], ['sp', 'Spend'], ['sat', 'Avg rating']];
    const hit = list.filter(e => !q || [e.id, e.dept, e.country, e.level, e.plat].some(x => x.toLowerCase().includes(q)));
    hit.sort((x, y) => { const p = x[S.sort], r = y[S.sort]; if (p == null || r == null) return (p == null) - (r == null); return S.dir * (typeof p === 'string' ? p.localeCompare(r, 'en', { numeric: true }) : p - r); });
    $('people').innerHTML = `<thead><tr>${cols.map(c => `<th class="${c[2] ? 'l' : ''}" ${S.sort === c[0] ? `aria-sort="${S.dir > 0 ? 'ascending' : 'descending'}"` : ''}><button type="button" data-sort="${c[0]}">${c[1]}${S.sort === c[0] ? (S.dir > 0 ? ' ↑' : ' ↓') : ''}</button></th>`).join('')}</tr></thead><tbody>${hit.slice(0, S.limit).map(e => `<tr>${cols.slice(0, 5).map(c => `<td class="l">${esc(e[c[0]])}</td>`).join('')}<td>${e.pr.toLocaleString('en-US')}</td><td>${usd2(e.sp)}</td><td>${e.sat == null ? 'None' : one(e.sat)}</td></tr>`).join('')}</tbody>`;
    $('shown').textContent = hit.length ? `Showing ${Math.min(S.limit, hit.length)} of ${hit.length}` : 'No employee matches that search.'; $('more').hidden = S.limit >= hit.length;
  }
}

function finding(now, old, heads, budget, len) {
  const gap = budget ? 1 - now.sp / (budget * len) : null, tail = gap == null ? '' : Math.abs(gap) < .005 ? ' Spend is on budget.' : ` Spend is ${Math.abs(gap * 100).toFixed(0)}% ${gap >= 0 ? 'under' : 'over'} budget.`;
  if (!old?.pr) return `${pct(now.users / heads)} of ${heads.toLocaleString('en-US')} people used an AI tool in this period.` + tail;
  const p = change(now.pr, old.pr), s = change(now.sp, old.sp), c = change(now.sp / now.pr, old.sp / old.pr), w = x => `${x >= 0 ? 'grew' : 'fell'} ${Math.abs(x * 100).toFixed(0)}%`;
  return `Prompts ${w(p)} and spend ${w(s)}, so each prompt now costs ${Math.abs(c * 100).toFixed(0)}% ${c <= 0 ? 'less' : 'more'} than in the prior period.` + tail;
}

function satFinding(now, old, heads, budget, len, a, b) {
  if (!now.n) return 'Nobody left a rating in this period.';
  const by = [...agg(rows, a, b, r => D.emps[r.e].dept)].filter(x => x[1].n).map(([k, o]) => [k, o.s / o.n]).sort((x, y) => y[1] - x[1]), lead = `${pct(now.hi / now.n)} of ratings are 4 or 5.`;
  return by.length > 1 ? `${lead} ${by[0][0]} is happiest at ${one(by[0][1])}; ${by.at(-1)[0]} trails at ${one(by.at(-1)[1])}.` : lead;
}
function empFinding(now, old, heads, budget, len, a, b) {
  const v = [...agg(rows, a, b, r => r.e).values()].map(o => o.pr).sort((x, y) => y - x), k = Math.ceil(v.length / 10);
  return `The busiest ${k} of ${v.length} active users send ${(v.slice(0, k).reduce((x, y) => x + y, 0) / now.pr * 100).toFixed(0)}% of all prompts.` + (heads > now.users ? ` ${heads - now.users} people have not used AI in this period.` : '');
}

const seg = (id, opts, on) => { $(id).innerHTML = opts.map(([k, l]) => `<button type="button" data-seg="${id}" data-val="${k}" aria-pressed="${k === on}">${l}</button>`).join(''); };
const options = (id, list, val, all) => { const s = $('f-' + id); s.innerHTML = (all ? '<option value="">All</option>' : '') + list.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join(''); s.value = val; s.classList.toggle('on', !!all && !!val); };
function fillFilters() {
  options('end', Array.from({ length: last() - minEnd() + 1 }, (_, i) => [last() - i, label(last() - i)]), S.end);
  $('f-len').value = S.len;
  for (const k in FILTERS) options(k, uniq(k === 'plat' ? D.rows.map(r => r.p) : D.emps.filter(e => k !== 'country' || !S.region || e.region === S.region).map(e => e[k])).map(x => [x, x]), S[k], true);
  $('source').innerHTML = D.simulated ? `<b>Simulated sample data</b> ${D.emps.length} fictional employees. Not real figures for any company or product.` : `<b>Your data</b> ${D.emps.length.toLocaleString('en-US')} employees, ${D.months.length} months.`;
}

/* ---------- events ---------- */
const save = () => { if (D.simulated) try { localStorage.setItem('ai-adoption-v1', JSON.stringify({ ...S, q: '', limit: 25 })); } catch { } };
const act = () => { hideTip(); render(); save(); };
$('filters').onsubmit = e => e.preventDefault();
$('filters').onchange = e => { const k = e.target.id.slice(2); S[k] = k === 'end' || k === 'len' ? +e.target.value : e.target.value; if (k === 'region' && S.country && !D.emps.some(x => x.country === S.country && (!S.region || x.region === S.region))) S.country = ''; act(); };
$('reset').onclick = () => { S = { ...fresh(), metric: S.metric, grain: S.grain }; $('q').value = ''; act(); };
document.querySelector('main').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return; const x = t.dataset;
  if (x.seg) { S[x.seg] = x.val; act(); document.querySelector(`[data-seg="${x.seg}"][data-val="${x.val}"]`)?.focus(); }
  else if (x.set) { S[x.set] = S[x.set] === x.val ? '' : x.val; act(); }
  else if (x.sort) { S.dir = S.sort === x.sort ? -S.dir : ['pr', 'sp', 'sat'].includes(x.sort) ? -1 : 1; S.sort = x.sort; act(); document.querySelector(`[data-sort="${x.sort}"]`)?.focus(); }
  else if (x.spin && Object.hasOwn(COUNTRIES, x.spin)) { const c = COUNTRIES[x.spin]; rot = [-c[1], -c[2]]; globe(); document.querySelectorAll('[data-spin]').forEach(b => b.classList.toggle('on', b === t)); }
});
$('q').oninput = e => { S.q = e.target.value; S.limit = 25; render(); };
$('more').onclick = () => { S.limit += 25; render(); };
const load = text => { try { D = parseCSV(text); S = fresh(); $('q').value = ''; act(); $('msg').textContent = 'Loaded. Every page now uses your data.'; } catch (e) { $('msg').textContent = e.message; } };
$('load').onclick = () => load($('csv').value);
$('file').onchange = async e => { const f = e.target.files[0]; if (f) load(await f.text()); e.target.value = ''; };
$('sample').onclick = () => { D = simulate(); S = fresh(); $('q').value = ''; act(); $('msg').textContent = 'Showing the sample data.'; };
const route = () => { const h = location.hash.slice(1); page = Object.hasOwn(PAGES, h) ? h : 'overview'; hideTip(); render(); };
addEventListener('hashchange', route);

/* ---------- start ---------- */
const start = () => {
  try { S = { ...S, ...JSON.parse(localStorage.getItem('ai-adoption-v1') || '{}') }; } catch { }
  for (const k in FILTERS) if (S[k] && !(k === 'plat' ? D.rows.some(r => r.p === S[k]) : D.emps.some(e => e[k] === S[k]))) S[k] = '';
  if (!METRICS[S.metric]) S.metric = 'users';
  route();
  let w = 0; const ro = new ResizeObserver(() => { const n = document.querySelector('main').clientWidth; if (n !== w) { w = n; render(); } }); ro.observe(document.querySelector('main'));
  const mo = new MutationObserver(render); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
};
start();
}
