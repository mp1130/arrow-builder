// Arrow Lab sweet spots. Every key number of the build with its graph and the gold zone for
// your bow type, release and what you shoot. Graphs sweep the one setting that moves each
// number most, using the same physics as the rest of the app, and mark where you are now.
import { compute, targetsFor, flyPointMass, sampleAt, profileArea, GR_G, GR_KG, IN_M, YD_M, FPS_MS, IN2_M2 } from './physics.js';

const clone = (o) => JSON.parse(JSON.stringify(o));
const fx = (x, d = 1) => (x == null || !isFinite(x) ? 'n/a' : Number(x).toFixed(d));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const range = (a, b, s) => { const o = []; for (let v = a; v <= b + 1e-9; v += s) o.push(+v.toFixed(6)); return o; };
const STATUS = { gold: 'Sweet spot', good: 'Close', warn: 'Off the sweet spot', bad: 'Problem', info: 'Info' };
const inBand = (v, b) => b && v >= b[0] && v <= b[1];
const rate = (v, gold, good) => (inBand(v, gold) ? 'gold' : inBand(v, good) ? 'good' : 'warn');

// ---------------------------------------------------------------------------
// Sweet spot rules by bow type, release and use
// ---------------------------------------------------------------------------
export function zones(R, st) {
  const bt = R.bt, P = R.P, tg = targetsFor(P, bt);
  const fingers = st.bow.release === 'fingers';
  let spine = null;
  if (!bt.xbow) {
    if (bt.id === 'olympic') spine = { gold: [0.98, 1.02], good: [0.95, 1.05], ideal: 1.0, why: 'Olympic recurve off the fingers: the shaft has to bend around the riser the same way every shot, so the match has to be close.' };
    else if (bt.trad) spine = { gold: [0.97, 1.03], good: [0.93, 1.07], ideal: 1.0, why: 'Off the fingers the arrow bends around the riser (archer\'s paradox). Traditional bows need a close match or the arrow kicks left or right.' };
    else if (fingers) spine = { gold: [0.95, 1.03], good: [0.9, 1.08], ideal: 0.99, why: 'A compound shot with fingers still flexes the arrow sideways, so stay close to the chart.' };
    else spine = { gold: [0.93, 1.02], good: [0.88, 1.1], ideal: 0.975, why: 'With a release aid a slightly stiff shaft is the most forgiving, especially with fixed blade broadheads.' };
  }
  const makerMin = bt.xbow ? null : bt.trad ? 8 : 5;
  const gpp = tg.gpp && tg.gpp[2] > 0 ? { gold: [tg.gpp[0], tg.gpp[2]], ideal: tg.gpp[1], good: [makerMin || tg.gpp[0] - 1, tg.gpp[2] + 1.5], min: makerMin } : null;
  const foc = { gold: [tg.foc[0], tg.foc[1]], ideal: (tg.foc[0] + tg.foc[1]) / 2, good: [tg.foc[0] - 2, tg.foc[1] + 4] };
  const hunting = !!(P.ke || P.mom);
  return { spine, gpp, foc, hunting, ke: P.ke || null, mom: P.mom || null, steer: { gold: [0, 0.35], good: [0, 0.6] }, spinYd: 3, maxAngle: st.fletch.mat === 'feather' ? 6 : 5 };
}

// ---------------------------------------------------------------------------
// Small SVG charts
// ---------------------------------------------------------------------------
function niceStep(x) { const p = Math.pow(10, Math.floor(Math.log10(x || 1))); const f = x / p; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p; }
function ticks(a, b, n = 4) { const st = niceStep((b - a) / n); const o = []; for (let v = Math.ceil(a / st - 1e-9) * st; v <= b + 1e-9; v += st) o.push(+v.toFixed(8)); return o; }
let clipN = 0;
function chart(o) {
  const W = 360, H = o.h || 196, m = { l: 44, r: 14, t: 14, b: 32 };
  const pw = W - m.l - m.r, ph = H - m.t - m.b;
  const xr = o.x, yr = o.y;
  const X = (x) => m.l + ((x - xr.min) / (xr.max - xr.min)) * pw;
  const Y = (y) => m.t + ph - ((y - yr.min) / (yr.max - yr.min)) * ph;
  const cy = (y) => Math.min(yr.max, Math.max(yr.min, y)), cx = (x) => Math.min(xr.max, Math.max(xr.min, x));
  const id = 'gc' + clipN++;
  let s = `<svg class="gchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria || '')}"><defs><clipPath id="${id}"><rect x="${m.l}" y="${m.t}" width="${pw}" height="${ph}"/></clipPath></defs>`;
  s += `<rect class="plot" x="${m.l}" y="${m.t}" width="${pw}" height="${ph}"/>`;
  for (const b of o.bandsY || []) { const y0 = Y(cy(b.to)), y1 = Y(cy(b.from)); if (y1 > y0) s += `<rect class="band ${b.cls}" x="${m.l}" y="${y0}" width="${pw}" height="${y1 - y0}"/>`; }
  for (const b of o.bandsX || []) { const x0 = X(cx(b.from)), x1 = X(cx(b.to)); if (x1 > x0) s += `<rect class="band ${b.cls}" x="${x0}" y="${m.t}" width="${x1 - x0}" height="${ph}"/>`; }
  for (const b of o.boxes || []) { const x0 = X(cx(b.x0)), x1 = X(cx(b.x1)), y0 = Y(cy(b.y1)), y1 = Y(cy(b.y0)); if (x1 > x0 && y1 > y0) s += `<rect class="band ${b.cls}" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"/>`; }
  for (const t of ticks(yr.min, yr.max, o.yTicks || 4)) s += `<line class="grid" x1="${m.l}" x2="${m.l + pw}" y1="${Y(t)}" y2="${Y(t)}"/><text class="tick" x="${m.l - 5}" y="${Y(t) + 3.5}" text-anchor="end">${yr.fmt ? yr.fmt(t) : t}</text>`;
  for (const t of ticks(xr.min, xr.max, o.xTicks || 5)) s += `<line class="grid" y1="${m.t}" y2="${m.t + ph}" x1="${X(t)}" x2="${X(t)}"/><text class="tick" x="${X(t)}" y="${m.t + ph + 13}" text-anchor="middle">${xr.fmt ? xr.fmt(t) : t}</text>`;
  if (xr.label) s += `<text class="axis" x="${m.l + pw / 2}" y="${H - 3}" text-anchor="middle">${esc(xr.label)}</text>`;
  if (yr.label) s += `<text class="axis" transform="translate(11 ${m.t + ph / 2}) rotate(-90)" text-anchor="middle">${esc(yr.label)}</text>`;
  s += `<g clip-path="url(#${id})">`;
  for (const l of o.hlines || []) s += `<line class="ref ${l.cls || ''}" x1="${m.l}" x2="${m.l + pw}" y1="${Y(l.y)}" y2="${Y(l.y)}"/>${l.label ? `<text class="reflbl" x="${m.l + pw - 3}" y="${Y(l.y) - 3}" text-anchor="end">${esc(l.label)}</text>` : ''}`;
  for (const l of o.vlines || []) { const right = X(l.x) > m.l + pw * 0.7; s += `<line class="ref ${l.cls || ''}" y1="${m.t}" y2="${m.t + ph}" x1="${X(l.x)}" x2="${X(l.x)}"/>${l.label ? `<text class="reflbl" x="${X(l.x) + (right ? -3 : 3)}" y="${m.t + 10}" text-anchor="${right ? 'end' : 'start'}">${esc(l.label)}</text>` : ''}`; }
  for (const ser of o.series || []) {
    let d = '', pen = false;
    for (const [x, y] of ser.pts) {
      if (y == null || !isFinite(y) || !isFinite(x)) { pen = false; continue; }
      d += `${pen ? 'L' : 'M'}${X(x).toFixed(1)},${Y(Math.max(yr.min - (yr.max - yr.min), Math.min(yr.max + (yr.max - yr.min), y))).toFixed(1)}`;
      pen = true;
    }
    s += `<path class="ser ${ser.cls || ''}" d="${d}"/>`;
  }
  for (const c of o.circles || []) s += `<circle class="${c.cls}" cx="${X(c.x)}" cy="${Y(c.y)}" r="${Math.abs(X(c.x + c.r) - X(c.x))}"/>`;
  for (const p of o.dots || []) s += `<circle class="dot ${p.cls || ''}" cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${p.r || 2}"/>`;
  s += '</g>';
  const used = [];
  for (const ser of o.series || []) if (ser.label && ser.pts.length) {
    const last = [...ser.pts].reverse().find(([x, y]) => y != null && isFinite(y) && y >= yr.min && y <= yr.max);
    if (!last) continue;
    let ly = Y(last[1]) - 5;
    for (const u of used) if (Math.abs(u - ly) < 11) ly = u + 12;
    used.push(ly);
    s += `<text class="serlbl ${ser.cls || ''}" x="${Math.min(X(last[0]), m.l + pw - 2)}" y="${Math.min(m.t + ph - 2, ly)}" text-anchor="end">${esc(ser.label)}</text>`;
  }
  for (const k of o.marks || []) {
    if (!isFinite(k.x) || !isFinite(k.y)) continue;
    const px = X(cx(k.x)), py = Y(cy(k.y));
    if (k.shape === 'star') s += `<path class="star" d="${star(px, py, 7)}"/>`;
    else s += `<circle class="mark ${k.cls || ''}" cx="${px}" cy="${py}" r="5"/>`;
    let anchor = k.anchor || 'start', dxl = k.dx || 8;
    if (!k.anchor && px > m.l + pw * 0.72) { anchor = 'end'; dxl = -8; }
    if (k.label) s += `<text class="marklbl ${k.shape === 'star' ? 'gold' : ''}" x="${px + dxl}" y="${py + (k.dy || -8)}" text-anchor="${anchor}">${esc(k.label)}</text>`;
  }
  return s + '</svg>';
}
function star(x, y, r) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    d += `${i ? 'L' : 'M'}${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)}`;
  }
  return d + 'Z';
}
function bisect(fn, lo, hi, target, it = 36) {
  let flo = fn(lo) - target, fhi = fn(hi) - target;
  if (!isFinite(flo) || !isFinite(fhi) || flo * fhi > 0) return null;
  for (let i = 0; i < it; i++) {
    const mid = (lo + hi) / 2, fm = fn(mid) - target;
    if (flo * fm <= 0) { hi = mid; fhi = fm; } else { lo = mid; flo = fm; }
  }
  return (lo + hi) / 2;
}

// ---------------------------------------------------------------------------
// Flex (dynamic spine)
// ---------------------------------------------------------------------------
function flexGauge(R, st, Z) {
  const mode = R.modes && R.modes.modes[0];
  const modeChart = mode ? chart({
    h: 150, aria: 'Bending shape', x: { min: 0, max: R.L, label: 'inches from nock groove' }, y: { min: -1.15, max: 1.15, label: 'bend', fmt: () => '' },
    hlines: [{ y: 0, cls: 'zero' }], series: [{ pts: mode.shape.map((q) => [q.x, q.w]), cls: 'cur' }],
    marks: mode.nodes.map((n, i) => ({ x: n, y: 0, cls: 'node', label: `node ${fx(n, 1)}`, dy: i ? 16 : -8 })),
  }) : '';
  if (!Z.spine || R.spine.ratio == null) {
    return { id: 'flex', title: 'Flex', status: 'info', value: mode ? `${fx(mode.f, 0)} Hz` : 'n/a', short: 'Crossbow bolts are not spine matched', nums: mode ? [['First bending frequency', `${fx(mode.f, 1)} Hz`], ['Nodes from nock', mode.nodes.map((n) => fx(n, 1)).join(' and ') + ' in']] : [], chart: modeChart, why: 'Crossbow makers pick the bolt. The bend shape still shows where the bolt flexes.', move: '' };
  }
  const zs = Z.spine;
  const ratio = R.spine.ratio, req = R.spine.req;
  const ratioAt = (s) => compute(s, { quick: true }).spine.ratio;
  const sh = R.sh.shaft;
  const sizes = sh.custom ? [] : sh.sizes.filter((z) => z.spine > 0);
  const idx = sizes.findIndex((z) => R.sh.size && z.spine === R.sh.size.spine);
  const fam = sizes.length ? [idx + 1, idx, idx - 1].filter((i) => i >= 0 && i < sizes.length).map((i) => sizes[i]) : [];
  const pws = range(50, 300, 10);
  const series = fam.length ? fam.map((z) => ({
    label: z.label || String(z.spine), cls: z === sizes[idx] ? 'cur' : 'alt',
    pts: pws.map((pw) => { const s2 = clone(st); s2.arrow.spine = z.spine; s2.front.pointGr = pw; return [pw, ratioAt(s2)]; }),
  })) : [{ label: R.sh.sizeLabel, cls: 'cur', pts: pws.map((pw) => { const s2 = clone(st); s2.front.pointGr = pw; return [pw, ratioAt(s2)]; }) }];
  const goldPw = bisect((pw) => { const s2 = clone(st); s2.front.pointGr = pw; return ratioAt(s2); }, 25, 400, zs.ideal);
  const goldLen = bisect((L) => { const s2 = clone(st); s2.arrow.length = L; return ratioAt(s2); }, 20, 34, zs.ideal);
  let best = null;
  for (const z of sizes) { const s2 = clone(st); s2.arrow.spine = z.spine; const rr = ratioAt(s2); if (!best || Math.abs(rr - zs.ideal) < Math.abs(best.r - zs.ideal)) best = { z, r: rr }; }
  const status = rate(ratio, zs.gold, zs.good);
  const pct = (ratio - 1) * 100;
  const lean = Math.abs(pct) < 0.5 ? 'right on the chart' : `${fx(Math.abs(pct), 1)}% ${pct < 0 ? 'stiff' : 'weak'}`;
  const nums = [
    ['Spine match (shaft / needed)', `${fx(ratio, 3)}, ${lean}`],
    ['Sweet spot for your bow', `${fx(zs.gold[0], 2)} to ${fx(zs.gold[1], 2)} (gold), ${fx(zs.good[0], 2)} to ${fx(zs.good[1], 2)} ok`],
    ['Your shaft bends', `${fx(R.sh.defl, 3)} in (spine ${R.sh.sizeLabel})`],
    ['Your setup wants', `${fx(req.defl, 3)} in (spine near ${Math.round(req.defl * 1000)})`],
    ['Dynamic load on the arrow', `${fx(req.E, 1)} lb, ${fx(req.EL, 1)} lb at this length`],
    ['Gold point weight on this shaft', goldPw ? `${Math.round(goldPw)} gr` : 'out of range'],
    ['Gold arrow length on this shaft', goldLen ? `${fx(goldLen, 2)} in` : 'out of range'],
    ['Best size in this model', best ? `${best.z.label || best.z.spine} (match ${fx(best.r, 3)})` : 'n/a'],
  ];
  if (mode) nums.push(['First bending frequency', `${fx(mode.f, 1)} Hz`], ['Flex nodes from nock', `${mode.nodes.map((n) => fx(n, 1)).join(' and ')} in`]);
  const ys = series.flatMap((q) => q.pts.map((p) => p[1])).filter(isFinite);
  const c = chart({
    aria: 'Spine match against point weight',
    x: { min: 50, max: 300, label: 'point weight (gr)' },
    y: { min: Math.min(0.75, Math.min(...ys) - 0.02), max: Math.max(1.3, Math.min(1.6, Math.max(...ys))), label: 'spine match', fmt: (v) => v.toFixed(2) },
    bandsY: [{ from: zs.good[0], to: zs.good[1], cls: 'good' }, { from: zs.gold[0], to: zs.gold[1], cls: 'gold' }],
    hlines: [{ y: 1, cls: 'zero', label: 'chart match' }],
    series,
    marks: [goldPw ? { x: goldPw, y: zs.ideal, shape: 'star', label: `gold ${Math.round(goldPw)} gr`, dy: 18 } : null, { x: +st.front.pointGr, y: ratio, label: 'you', anchor: 'end', dx: -8 }].filter(Boolean),
  });
  return {
    id: 'flex', title: 'Flex (spine)', status, value: fx(ratio, 3), unit: 'match', short: `${lean}. Gold ${fx(zs.gold[0], 2)} to ${fx(zs.gold[1], 2)}`,
    bar: { min: 0.75, max: 1.3, gold: zs.gold, good: zs.good, v: ratio },
    nums, chart: c, chart2: modeChart, chart2Title: 'How the shaft bends (first mode, exaggerated)',
    why: zs.why,
    move: 'Lines are this model\'s spine sizes. A stiffer spine, a shorter arrow or a lighter point moves you down. A heavier point, a longer arrow or more draw weight moves you up. Spin direction does not change flex.',
  };
}

// ---------------------------------------------------------------------------
// Weight and grains per pound
// ---------------------------------------------------------------------------
function weightGauge(R, st, Z) {
  const g = { shaft: 0, front: 0, rear: 0, glue: 0, other: 0 };
  for (const p of R.parts) { const k = p.key === 'shaft' ? 'shaft' : p.group === 'glue' ? 'glue' : p.group === 'front' ? 'front' : p.group === 'rear' ? 'rear' : 'other'; g[k] += p.gr; }
  const dw = +st.bow.drawWeight;
  const nums = [
    ['Total', `${fx(R.total, 1)} gr = ${fx(R.grams, 2)} g`],
    ['Grains per pound', `${fx(R.gpp, 2)} gr/lb at ${dw} lb`],
    ['Front end (point, insert, collar)', `${fx(g.front, 1)} gr`],
    ['Shaft', `${fx(g.shaft, 1)} gr`],
    ['Back end (nock, vanes, wrap)', `${fx(g.rear, 1)} gr`],
    ['Glue', `${fx(g.glue, 1)} gr`],
  ];
  let status = 'info', short = '', bar = null, gold = '';
  if (Z.gpp && !R.bt.xbow) {
    status = R.gpp < (Z.gpp.min || 0) ? 'bad' : rate(R.gpp, Z.gpp.gold, Z.gpp.good);
    nums.splice(2, 0, ['Sweet spot for this use', `${Z.gpp.gold[0]} to ${Z.gpp.gold[1]} gr/lb (ideal ${Z.gpp.ideal}) = ${Math.round(Z.gpp.gold[0] * dw)} to ${Math.round(Z.gpp.gold[1] * dw)} gr`]);
    if (Z.gpp.min) nums.splice(3, 0, ['Bow maker minimum', `${Z.gpp.min} gr/lb = ${Math.round(Z.gpp.min * dw)} gr`]);
    short = `${fx(R.gpp, 2)} gr/lb. Gold ${Z.gpp.gold[0]} to ${Z.gpp.gold[1]}`;
    bar = { min: 3, max: R.bt.trad ? 15 : 12, gold: Z.gpp.gold, good: Z.gpp.good, v: R.gpp, bad: Z.gpp.min };
    gold = `Ideal ${Math.round(Z.gpp.ideal * dw)} gr (${Z.gpp.ideal} gr/lb)`;
  } else {
    const min = +st.bow.xbowBolt || R.P.weightMin || 400;
    status = R.total >= min ? 'gold' : 'warn';
    short = `${fx(R.total, 0)} gr bolt, maker rated ${min} gr`;
    bar = { min: min - 150, max: min + 250, gold: [min, min + 100], good: [min, min + 200], v: R.total };
  }
  // stacked bar + scale
  const W = 360, total = R.total, parts = [['Front', g.front, 'front'], ['Shaft', g.shaft, 'shaftc'], ['Back', g.rear, 'rearc'], ['Glue', g.glue, 'gluec']];
  let x = 14, s = `<svg class="gchart" viewBox="0 0 ${W} 150" role="img" aria-label="Weight split">`;
  s += `<text class="axis" x="14" y="16">Where the weight is</text>`;
  for (const [lbl, v, cls] of parts) {
    const w = ((W - 28) * v) / total;
    s += `<rect class="stack ${cls}" x="${x}" y="24" width="${Math.max(0, w)}" height="26"/>`;
    if (w > 46) s += `<text class="stacklbl" x="${x + w / 2}" y="41" text-anchor="middle">${lbl} ${fx(v, 0)}</text>`;
    x += w;
  }
  if (bar) {
    const X = (v) => 14 + ((Math.min(bar.max, Math.max(bar.min, v)) - bar.min) / (bar.max - bar.min)) * (W - 28);
    s += `<text class="axis" x="14" y="76">${R.bt.xbow ? 'Bolt weight (gr)' : 'Grains per pound'}</text>`;
    s += `<rect class="scale" x="14" y="84" width="${W - 28}" height="16" rx="3"/>`;
    s += `<rect class="band good" x="${X(bar.good[0])}" y="84" width="${X(bar.good[1]) - X(bar.good[0])}" height="16"/>`;
    s += `<rect class="band gold" x="${X(bar.gold[0])}" y="84" width="${X(bar.gold[1]) - X(bar.gold[0])}" height="16"/>`;
    if (bar.bad) s += `<rect class="band badz" x="14" y="84" width="${X(bar.bad) - 14}" height="16"/>`;
    for (const t of ticks(bar.min, bar.max, 6)) s += `<text class="tick" x="${X(t)}" y="114" text-anchor="middle">${t}</text>`;
    if (Z.gpp && !R.bt.xbow) s += `<path class="star" d="${star(X(Z.gpp.ideal), 92, 6)}"/>`;
    s += `<rect class="needle" x="${X(bar.v) - 1.5}" y="78" width="3" height="28" rx="1.5"/><text class="marklbl" x="${X(bar.v)}" y="132" text-anchor="middle">you ${R.bt.xbow ? fx(R.total, 0) : fx(R.gpp, 2)}</text>`;
  }
  s += '</svg>';
  return { id: 'weight', title: 'Arrow weight', status, value: fx(R.total, 1), unit: 'gr', short, bar, nums, chart: s, why: `Heavier arrows are quieter and hit harder. Lighter arrows shoot flatter. ${gold}.`, move: 'Point weight, insert weight and shaft GPI move it most. Each 10 gr of point weight adds about 10 gr total.' };
}

// ---------------------------------------------------------------------------
// FOC
// ---------------------------------------------------------------------------
function focGauge(R, st, Z) {
  const zf = Z.foc;
  const pws = range(50, 300, 10);
  const pts = pws.map((pw) => { const s2 = clone(st); s2.front.pointGr = pw; return [pw, compute(s2, { quick: true }).foc]; });
  const mid = R.focTargets ? R.focTargets.find((q) => Math.abs(q.foc - zf.ideal) < 1e-6) : null;
  const goldPw = mid && mid.point ? mid.point : null;
  const status = rate(R.foc, zf.gold, zf.good);
  const bpLo = R.L * (0.5 + zf.gold[0] / 100), bpHi = R.L * (0.5 + zf.gold[1] / 100);
  const ys = pts.map((p) => p[1]);
  const c = chart({
    aria: 'FOC against point weight', x: { min: 50, max: 300, label: 'point weight (gr)' },
    y: { min: Math.floor(Math.min(...ys, zf.good[0]) - 1), max: Math.ceil(Math.max(...ys, zf.good[1]) + 1), label: 'FOC %' },
    bandsY: [{ from: zf.good[0], to: zf.good[1], cls: 'good' }, { from: zf.gold[0], to: zf.gold[1], cls: 'gold' }],
    series: [{ pts, cls: 'cur' }],
    marks: [goldPw ? { x: goldPw, y: zf.ideal, shape: 'star', label: `gold ${Math.round(goldPw)} gr`, dy: 18 } : null, { x: +st.front.pointGr, y: R.foc, label: 'you', anchor: 'end', dx: -8 }].filter(Boolean),
  });
  return {
    id: 'foc', title: 'FOC (balance)', status, value: fx(R.foc, 1), unit: '%', short: `Balance ${fx(R.bp, 2)} in from nock. Gold ${zf.gold[0]} to ${zf.gold[1]}%`,
    bar: { min: 0, max: 30, gold: zf.gold, good: zf.good, v: R.foc },
    nums: [
      ['FOC', `${fx(R.foc, 2)}%`],
      ['Sweet spot for this use', `${zf.gold[0]} to ${zf.gold[1]}%`],
      ['Balance point', `${fx(R.bp, 2)} in from nock groove (${fx(R.bpFromTip, 2)} in from the shaft end)`],
      ['Gold balance zone', `${fx(bpLo, 2)} to ${fx(bpHi, 2)} in from nock`],
      ['Point weight for gold center', goldPw ? `${Math.round(goldPw)} gr (${fx(zf.ideal, 1)}% FOC)` : 'out of range'],
      ['Weight up front', `${fx(R.frontGr, 1)} gr`],
    ],
    chart: c, why: 'More weight up front steadies broadhead flight and helps penetration, but adds drop. The gold band is the range used for this kind of shooting with your bow type.',
    move: 'Point weight, a heavier insert or brass weight raise it. Heavy nocks, wraps and big vanes lower it. A shorter arrow raises it a little.',
  };
}

// ---------------------------------------------------------------------------
// Energy and momentum (or speed for 3D rules)
// ---------------------------------------------------------------------------
const pmOf = (Rl) => { const u0 = Rl.v0 * FPS_MS; return { v0: u0, m: Rl.total * GR_KG, rho: Rl.air.rho, cdaShaft: Rl.drag.shaft, cdaRest: Rl.drag.total - Rl.drag.shaft, u0 }; };
function v40(Rl) { const tr = flyPointMass(pmOf(Rl), 0.012, 41 * YD_M); const s = sampleAt(tr, 40 * YD_M); return s ? s.v / FPS_MS : null; }
function energyGauge(R, st, Z) {
  const row40 = R.table.find((t) => t.yd === 40);
  const sweep = range(50, 300, 10).map((pw) => { const s2 = clone(st); s2.front.pointGr = pw; const Rl = compute(s2, { lite: true }); return { total: Rl.total, v0: Rl.v0, ke: Rl.ke, mom: Rl.mom, v40: v40(Rl), gpp: Rl.gpp }; });
  const nums = [
    ['Speed at the bow', `${fx(R.v0, 1)} fps`],
    ['Kinetic energy at the bow', `${fx(R.ke, 1)} ft-lb (${R.keClass ? R.keClass.label : ''})`],
    ['Momentum at the bow', `${fx(R.mom, 3)} slug ft/s`],
  ];
  if (row40) nums.push(['At 40 yd', `${fx(row40.fps, 1)} fps, ${fx(row40.ke, 1)} ft-lb, ${fx(row40.mom, 3)} momentum`]);
  const tot = sweep.map((q) => q.total);
  const dw = +st.bow.drawWeight;
  if (Z.hunting) {
    const keT = Z.ke || 40, momT = Z.mom || 0.4;
    nums.push(['Gold for this game', `${keT}+ ft-lb and ${momT}+ momentum at the bow`]);
    const okKe = R.ke >= keT, okMom = R.mom >= momT;
    const status = okKe && okMom ? 'gold' : (R.ke >= keT * 0.9 && R.mom >= momT * 0.9) ? 'good' : R.ke < keT * 0.75 ? 'bad' : 'warn';
    const keP = sweep.map((q) => [q.total, (q.ke / keT) * 100]), moP = sweep.map((q) => [q.total, (q.mom / momT) * 100]);
    const ys = [...keP, ...moP].map((p) => p[1]);
    const gx = Z.gpp ? { from: Z.gpp.gold[0] * dw, to: Z.gpp.gold[1] * dw, cls: 'goldx' } : null;
    const c = chart({
      aria: 'Energy and momentum against arrow weight', x: { min: Math.min(...tot), max: Math.max(...tot), label: 'total arrow weight (gr)' },
      y: { min: Math.min(60, Math.floor(Math.min(...ys) / 10) * 10), max: Math.max(160, Math.ceil(Math.max(...ys) / 10) * 10), label: '% of target', fmt: (v) => `${v}%` },
      bandsX: gx ? [gx] : [], bandsY: [{ from: 100, to: 1000, cls: 'gold' }],
      hlines: [{ y: 100, cls: 'zero', label: 'target' }],
      series: [{ pts: keP, cls: 'ke', label: 'energy' }, { pts: moP, cls: 'mom', label: 'momentum' }],
      marks: [{ x: R.total, y: (R.ke / keT) * 100, cls: 'ke' }, { x: R.total, y: (R.mom / momT) * 100, cls: 'mom', label: 'you', anchor: 'end', dx: -8 }],
    });
    // lightest arrow that clears both targets and sits in the weight band
    const goldMin = sweep.find((q) => q.ke >= keT && q.mom >= momT && (!Z.gpp || q.gpp >= Z.gpp.gold[0]));
    if (goldMin) nums.push(['Lightest gold arrow', `${fx(goldMin.total, 0)} gr (${fx(goldMin.v0, 0)} fps)`]);
    return { id: 'energy', title: 'Energy and momentum', status, value: fx(R.ke, 1), unit: 'ft-lb', short: `${fx(R.mom, 3)} momentum. Gold ${keT}+ ft-lb, ${momT}+`, bar: { min: 0, max: Math.max(keT * 2, R.ke * 1.1), gold: [keT, 1e9], good: [keT * 0.9, 1e9], v: R.ke }, nums, chart: c, why: 'Energy is what the arrow carries. Momentum is how hard it is to stop, which tracks penetration better. Heavier arrows gain momentum faster than they lose energy on a compound.', move: 'Shaded column is the arrow weight sweet spot. Both lines above 100% means the build clears the guide for this game.' };
  }
  // Target and 3D: speed against the rule limit
  const lim = (R.P.rules || []).map((k) => ({ ASA280: 280, ASA290: 290, IBO: 290, NFAA: 300 }[k])).filter(Boolean)[0] || null;
  const spd = sweep.map((q) => [q.total, q.v0]);
  const status = lim ? (R.v0 <= lim && R.v0 >= lim - 8 ? 'gold' : R.v0 <= lim ? 'good' : 'bad') : 'info';
  if (lim) nums.push(['Speed limit for these rules', `${lim} fps`]);
  const c = chart({
    aria: 'Speed against arrow weight', x: { min: Math.min(...tot), max: Math.max(...tot), label: 'total arrow weight (gr)' },
    y: { min: Math.floor(Math.min(...spd.map((p) => p[1])) / 10) * 10, max: Math.ceil(Math.max(...spd.map((p) => p[1]), lim || 0) / 10) * 10 + 10, label: 'fps' },
    bandsY: lim ? [{ from: lim - 8, to: lim, cls: 'gold' }] : [],
    hlines: lim ? [{ y: lim, cls: 'bad', label: `${lim} fps limit` }] : [],
    series: [{ pts: spd, cls: 'cur' }], marks: [{ x: R.total, y: R.v0, label: 'you', anchor: 'end', dx: -8 }],
  });
  return { id: 'energy', title: lim ? 'Speed vs rules' : 'Speed and energy', status, value: fx(R.v0, 0), unit: 'fps', short: lim ? `Gold is just under ${lim} fps` : `${fx(R.ke, 1)} ft-lb`, bar: lim ? { min: lim - 60, max: lim + 20, gold: [lim - 8, lim], good: [lim - 30, lim], v: R.v0 } : null, nums, chart: c, why: lim ? 'For speed capped classes the flattest legal arrow is the one just under the limit, with a few fps to spare for chronograph variance.' : 'Target arrows trade weight for a flatter path and less wind drift.', move: 'Lighter arrows are faster. Chronograph to confirm before a tournament.' };
}

// ---------------------------------------------------------------------------
// Trajectory and wind
// ---------------------------------------------------------------------------
function trajGauge(R, st, Z) {
  const vital = R.face && R.face.vital ? R.face.vital : null;
  const pts = R.trajZero.filter((q) => q.x <= 72 * YD_M).map((q) => [q.x / YD_M, (q.y - R.hs) / IN_M]);
  const rows = R.table.filter((t) => t.yd >= 20 && t.yd <= 60);
  const nums = rows.map((t) => [`At ${t.yd} yd`, `${t.drop >= 0 ? '+' : ''}${fx(t.drop, 1)} in, pin gap ${fx(t.pinGap, 3)} in`]);
  nums.unshift(['Sighted in at', `${st.env.zeroYd} yd, peep ${st.env.sightHeight} in above the arrow`]);
  let status = 'info', short = '';
  if (vital && R.mpbr) {
    nums.push(['Point blank (aim dead on)', `${fx(R.mpbr.near, 0)} to ${fx(R.mpbr.far, 0)} yd for ${fx(vital * 2, 0)} in vitals${R.mpbr.zero ? `, zero at ${fx(R.mpbr.zero, 0)} yd` : ''}`]);
    status = R.mpbr.far >= 30 ? 'gold' : R.mpbr.far >= 25 ? 'good' : 'warn';
    short = `Dead on hold to ${fx(R.mpbr.far, 0)} yd. Gold 30+ yd`;
  } else short = `${fx((R.table.find((t) => t.yd === 40) || {}).drop, 1)} in at 40 yd`;
  const ys = pts.map((p) => p[1]);
  const c = chart({
    aria: 'Trajectory', x: { min: 0, max: 70, label: 'yards' },
    y: { min: Math.max(-60, Math.floor(Math.min(...ys, vital ? -vital * 1.5 : -10) / 5) * 5), max: Math.max(6, Math.ceil(Math.max(...ys) + 2)), label: 'inches vs aim' },
    bandsY: vital ? [{ from: -vital, to: vital, cls: 'gold' }] : [],
    hlines: [{ y: 0, cls: 'zero', label: 'aim' }],
    vlines: [{ x: +st.env.zeroYd, cls: 'zeroyd', label: `zero ${st.env.zeroYd}` }],
    series: [{ pts, cls: 'cur' }],
    marks: [],
  });
  return { id: 'traj', title: 'Drop and point blank', status, value: R.mpbr && vital ? fx(R.mpbr.far, 0) : fx((R.table.find((t) => t.yd === 40) || {}).drop, 1), unit: R.mpbr && vital ? 'yd' : 'in', short, bar: vital && R.mpbr ? { min: 15, max: 45, gold: [30, 99], good: [25, 99], v: R.mpbr.far } : null, nums, chart: c, why: vital ? 'Gold band is your vital zone. Inside it you can hold dead on without a range call.' : 'Drop below your aim with your sight setup.', move: 'Faster, lighter arrows widen point blank range. Sight height and zero distance shift the curve.' };
}

function windGauge(R, st, Z) {
  const mph = +st.env.windMph;
  const vital = R.face && R.face.vital ? R.face.vital : (R.face && R.face.rings ? R.face.rings[1].r : 2);
  const rows = R.table.filter((t) => t.yd <= 70);
  const pts = [[0, 0], ...rows.map((t) => [t.yd, Math.abs(t.drift)])];
  const d40 = rows.find((t) => t.yd === 40);
  let inYd = null;
  for (let i = 1; i < pts.length; i++) if (pts[i][1] > vital && pts[i - 1][1] <= vital) { inYd = pts[i - 1][0] + ((vital - pts[i - 1][1]) / (pts[i][1] - pts[i - 1][1])) * (pts[i][0] - pts[i - 1][0]); break; }
  const v = d40 ? Math.abs(d40.drift) : 0;
  const reach = inYd || 70;
  const gy = R.face && R.face.vital ? [35, 25] : [30, 20];
  const status = mph <= 0 ? 'info' : reach >= gy[0] ? 'gold' : reach >= gy[1] ? 'good' : 'warn';
  const nums = rows.filter((t) => t.yd >= 20 && t.yd <= 60).map((t) => [`At ${t.yd} yd`, `${fx(Math.abs(t.drift), 1)} in`]);
  nums.unshift(['Crosswind', `${mph} mph, full value`]);
  nums.push(['Stays inside the zone to', inYd ? `${fx(inYd, 0)} yd` : '70+ yd']);
  const c = chart({
    aria: 'Wind drift', x: { min: 0, max: 70, label: 'yards' },
    y: { min: 0, max: Math.max(vital * 1.6, Math.ceil(Math.max(...pts.map((p) => p[1])) + 1)), label: 'drift (in)' },
    bandsY: [{ from: 0, to: vital, cls: 'good' }, { from: 0, to: vital / 2, cls: 'gold' }],
    hlines: [{ y: vital, cls: 'zero', label: R.face && R.face.vital ? 'vital edge' : '9 ring edge' }],
    series: [{ pts, cls: 'cur' }],
    marks: d40 ? [{ x: 40, y: v, label: `${fx(v, 1)} in at 40`, anchor: 'end', dx: -8 }] : [],
  });
  return { id: 'wind', title: 'Wind drift', status, value: inYd ? fx(inYd, 0) : '70+', unit: 'yd in zone', short: `${fx(v, 1)} in at 40 yd in ${mph} mph. Gold: in the zone to ${gy[0]}+ yd`, bar: { min: 10, max: 60, gold: [gy[0], 60], good: [gy[1], 60], v: Math.min(60, reach) }, nums, chart: c, why: `Drift grows with time in the air and with drag. Gold means a full value ${mph} mph crosswind still leaves you inside the ${R.face && R.face.vital ? 'vitals' : '9 ring'} out to ${gy[0]} yd if you hold center.`, move: 'Heavier and faster arrows, smaller diameter shafts and lower profile vanes drift less. Set the crosswind in Shooting conditions.' };
}

// ---------------------------------------------------------------------------
// Broadhead steering
// ---------------------------------------------------------------------------
function steerGauge(R, st, Z) {
  const s = R.stab;
  const hs = range(0.3, 0.8, 0.05);
  const line = (n) => hs.map((h) => { const s2 = clone(st); s2.fletch.h = h; s2.fletch.count = n; return [h, compute(s2, { lite: true }).stab.ratio]; });
  const s3 = line(3), s4 = line(4);
  const ys = [...s3, ...s4].map((p) => p[1]);
  const status = s.margin <= 0 ? 'bad' : s.ratio < 0.35 ? 'gold' : s.ratio < 0.6 ? 'good' : s.ratio < 0.85 ? 'warn' : 'bad';
  const c = chart({
    aria: 'Steering ratio against vane height', x: { min: 0.3, max: 0.8, label: 'vane height (in)', fmt: (v) => v.toFixed(2) },
    y: { min: 0, max: Math.max(1, Math.ceil(Math.max(...ys) * 10) / 10), label: 'head vs fletching', fmt: (v) => v.toFixed(1) },
    bandsY: [{ from: 0.35, to: 0.6, cls: 'good' }, { from: 0, to: 0.35, cls: 'gold' }],
    series: [{ pts: s3, cls: +st.fletch.count === 3 ? 'cur' : 'alt', label: '3 fletch' }, { pts: s4, cls: +st.fletch.count === 4 ? 'cur' : 'alt', label: '4 fletch' }],
    marks: [{ x: +st.fletch.h, y: s.ratio, label: 'you', anchor: 'end', dx: -8 }],
  });
  return {
    id: 'steer', title: R.pt.cat === 'field' ? 'Flight stability' : 'Broadhead steering', status, value: fx(s.ratio, 2), unit: 'ratio', short: `${s.risk}. Gold under 0.35`,
    bar: { min: 0, max: 1, gold: [0, 0.35], good: [0, 0.6], v: s.ratio },
    nums: [
      ['Front to rear steering ratio', `${fx(s.ratio, 3)} (${s.risk})`],
      ['Aero center', `${fx(s.cp, 2)} in from nock`],
      ['Balance point', `${fx(R.bp, 2)} in from nock`],
      ['Stability margin', `${fx(s.margin, 2)} in = ${fx(s.marginPct, 1)}% of length = ${fx(s.calibers, 0)} shaft diameters`],
      ['Head side force (relative)', `${fx(s.Nf, 3)} at ${fx(s.lf, 1)} in ahead of balance`],
      ['Fletching correction (relative)', `${fx(s.Nr, 3)} at ${fx(s.lr, 1)} in behind balance`],
    ],
    chart: c, why: 'How hard the head can steer the arrow compared with how hard the fletching pulls it straight. Under 0.35 the vanes win easily, so broadheads group with field points.',
    move: 'Taller or longer vanes, 4 fletch, a smaller cut, blades set farther back or a mechanical lower it.',
  };
}

// ---------------------------------------------------------------------------
// Spin
// ---------------------------------------------------------------------------
export function spinPhysics(R, st) {
  const V = R.v0 * FPS_MS, rho = R.air.rho, q = 0.5 * rho * V * V;
  let K = 0;
  for (const it of R.stab.items) K += it.N * (R.bp - it.x);
  K *= q * IN2_M2 * IN_M;
  const Iy = R.I * GR_KG * IN_M * IN_M;
  const wn = K > 0 ? Math.sqrt(K / Iy) : 0;
  const fl = st.fletch, od = R.sh.od, r = od / 2, n = +fl.count || 3, h = +fl.h, len = +fl.len;
  const Sv = profileArea(fl.profile || 'shield') * len * h;
  let N1 = (Math.PI / 2) * ((h * h) / Sv) * Sv + 0.07 * Sv;
  if (fl.mat === 'spin') N1 *= 0.8;
  N1 *= 0.85 * 0.8;
  const rv = r + 0.55 * h;
  let sum = n * N1 * rv * rv;
  const g = R.geo;
  if (g.pointCat === 'fixed') {
    const rf = g.pointDiaIn / 2;
    const blade = (cut, cnt) => { const hb = Math.max(0.05, cut / 2 - rf); const Sb = 0.5 * hb * g.bladeLenIn; const N = (Math.PI / 2) * ((hb * hb) / Sb) * Sb + 0.07 * Sb; const rb = rf * 0.55 + 0.55 * hb; return cnt * 0.6 * N * rb * rb; };
    sum += blade(g.cutIn, g.blades - g.nBleed) + (g.nBleed ? blade(g.bleederIn, g.nBleed) : 0);
  }
  const c = 0.5 * rho * V * sum * Math.pow(IN_M, 4);
  const ro = r * IN_M, ri = ((R.sh.idIn || od * 0.7) / 2) * IN_M;
  let Ix = 0;
  for (const p of R.parts) {
    const m = p.gr * GR_KG;
    if (p.key === 'shaft') Ix += (m * (ro * ro + ri * ri)) / 2;
    else if (p.key === 'vanes' || p.key === 'fletchglue') { const rr = (r + 0.4 * h) * IN_M; Ix += m * rr * rr; }
    else if (p.key === 'wrap') Ix += m * ro * ro;
    else if (p.key === 'point') { const rr = Math.max(r * 0.5, ((+st.front.cut || 0) / 2) * 0.3) * IN_M; Ix += m * rr * rr; }
    else Ix += m * (ri * 0.7) ** 2;
  }
  const tau = c > 0 ? Ix / c : 0.06;
  const target = 5 * wn; // spin that smooths out head and vane flaws (5x the weathervane rate)
  const rc = R.spin.rc;
  const kOf = (deg) => (0.75 * Math.tan((deg * Math.PI) / 180)) / rc;
  const yardsAt = (deg) => { const pEq = kOf(deg) * V; return pEq > target * 1.0001 ? (-tau * Math.log(1 - target / pEq) * V) / YD_M : Infinity; };
  return { V, wn, fn: wn / (2 * Math.PI), target, targetRpm: (target * 60) / (2 * Math.PI), tau, Ix, yardsAt, kOf };
}
function spinGauge(R, st, Z) {
  const sp = spinPhysics(R, st);
  const ang = R.spin.ang;
  const pEq = R.spin.k * sp.V;
  const yd = pEq > sp.target ? (-sp.tau * Math.log(1 - sp.target / pEq) * sp.V) / YD_M : Infinity;
  const hand = R.spin.hand;
  const dir = hand === 'left' ? 'counterclockwise' : 'clockwise';
  const pt = R.pt;
  let match = null;
  if (pt.bevel) { const bev = st.front.bevel || pt.bevel; match = bev === hand ? { ok: true, text: `${bev} bevel matches your ${hand} twist` } : { ok: false, text: `${bev} bevel fights your ${hand} twist on impact` }; }
  else if (pt.rot) match = pt.rot === hand ? { ok: true, text: `head turns ${pt.rot}, matches your twist` } : { ok: false, text: `head turns ${pt.rot}, against your ${hand} twist` };
  let status = yd <= Z.spinYd && ang <= Z.maxAngle + 1e-9 ? 'gold' : yd <= 6 ? 'good' : 'warn';
  if (match && !match.ok) status = 'bad';
  const angs = range(0, 6, 0.25);
  const pts = angs.map((a) => [a, Math.min(16, sp.yardsAt(a))]);
  let aMin = null;
  for (const a of range(0, 8, 0.05)) if (sp.yardsAt(a) <= Z.spinYd) { aMin = a; break; }
  const c = chart({
    aria: 'Yards to full spin against fletch angle', x: { min: 0, max: 6, label: 'fletch angle, offset + helical (deg)' },
    y: { min: 0, max: 15, label: 'yards to smoothing spin' },
    boxes: aMin != null ? [{ x0: aMin, x1: Z.maxAngle, y0: 0, y1: Z.spinYd, cls: 'gold' }] : [],
    bandsY: [{ from: 0, to: 6, cls: 'good' }],
    vlines: [{ x: Z.maxAngle, cls: 'zero', label: 'practical max' }],
    series: [{ pts, cls: 'cur' }],
    marks: [aMin != null ? { x: (aMin + Z.maxAngle) / 2, y: Z.spinYd / 2, shape: 'star', label: 'gold', dy: 4 } : null, { x: Math.min(6, ang), y: Math.min(15, yd), label: 'you', anchor: 'end', dx: -8 }].filter(Boolean),
  });
  const nums = [
    ['Spin at launch speed', `${Math.round(R.spin.rpmAt(R.v0)).toLocaleString()} rpm, ${fx(R.spin.revPerYd, 2)} turns per yard`],
    ['Direction', `${hand === 'left' ? 'Left' : 'Right'} twist, ${dir} seen from behind`],
    ['Fletch angle', `${fx(ang, 1)} deg (offset ${st.fletch.offset} + helical ${st.fletch.helical})`],
    ['Weathervane rate', `${fx(sp.fn, 2)} Hz (how fast the fletching swings the nose straight)`],
    ['Smoothing spin (5x that rate)', `${Math.round(sp.targetRpm).toLocaleString()} rpm`],
    ['Reaches smoothing spin at', isFinite(yd) ? `${fx(yd, 1)} yd` : 'never at this angle'],
    ['Gold fletch angle', aMin != null ? `${fx(aMin, 1)} to ${Z.maxAngle} deg` : 'needs more vane'],
    ['Spin up time constant', `${fx(sp.tau * 1000, 0)} ms (${fx((sp.tau * sp.V) / YD_M, 1)} yd)`],
  ];
  if (match) nums.push(['Head and fletching', match.text]);
  return {
    id: 'spin', title: 'Spin', status, value: Math.round(R.spin.rpmAt(R.v0)).toLocaleString(), unit: 'rpm', short: `${isFinite(yd) ? fx(yd, 1) + ' yd' : 'never'} to smoothing spin. Gold under ${Z.spinYd} yd`,
    bar: { min: 0, max: 10, gold: [0, Z.spinYd], good: [0, 6], v: Math.min(10, yd), inv: true },
    nums, chart: c, why: 'Spin does not hold the arrow straight, the fletching does. Spin averages out small flaws in the head and vanes so they cannot push the arrow one way. Once it turns about 5 times faster than the fletching swings the nose, the flaws cancel. The sooner it gets there the better.',
    move: 'More offset or helical spins it up sooner. Past about 5 deg the vanes start to hit rests and cost speed. Spin direction does not change flex or speed; with single bevel heads it must match the bevel.',
  };
}

// ---------------------------------------------------------------------------
// Group (filled in after the 100 shot run)
// ---------------------------------------------------------------------------
export function groupGauge(R, st, shots, gs, face, o) {
  if (!shots || !gs) return { id: 'group', title: `${o ? o.shots : 100} shot group`, status: 'info', value: '...', unit: '', short: 'Running 100 shots', nums: [], chart: '<div class="gwait">Running 100 shots...</div>', why: '', move: '' };
  const vital = face && face.vital ? face.vital : null;
  const lim = Math.max(vital ? vital * 1.6 : 6, gs.r90 * 1.4, ...shots.map((q) => Math.max(Math.abs(q.y), Math.abs(q.z)))) ;
  const L = Math.ceil(lim);
  let status = 'info', value, unit, short;
  const nums = [['Distance', `${o.yd} yd, ${shots.length} shots`], ['90% of shots inside', `${fx(gs.r90, 1)} in radius`], ['50% inside', `${fx(gs.cep50, 1)} in`], ['Average distance from group center', `${fx(gs.meanRadius, 2)} in`], ['Group center', `${fx(gs.mpiX, 1)} in side, ${fx(gs.mpiZ, 1)} in up`]];
  if (vital) {
    value = fx(gs.inVital, 0); unit = '% in vitals';
    status = gs.inVital >= 95 ? 'gold' : gs.inVital >= 85 ? 'good' : 'warn';
    short = `${fx(gs.r90, 1)} in 90% radius. Gold 95%+ in vitals`;
    nums.unshift(['In the vitals', `${fx(gs.inVital, 0)}% of shots (${fx(vital * 2, 0)} in zone)`]);
  } else if (face && face.rings) {
    value = fx(gs.avgScore, 2); unit = `avg of ${gs.maxScore}`;
    status = gs.avgScore >= gs.maxScore - 1 ? 'gold' : gs.avgScore >= gs.maxScore - 2 ? 'good' : 'warn';
    short = `${gs.xCount || 0} X. Gold ${gs.maxScore - 1}+ average`;
    nums.unshift(['Average score', `${fx(gs.avgScore, 2)} of ${gs.maxScore}`]);
  }
  nums.push(['Shooter and tune', `${o.skillLabel || o.skill}, tune ${o.tuneLabel || o.tune}`]);
  const c = chart({
    h: 300, aria: 'Simulated group', x: { min: -L, max: L, label: 'inches left / right' }, y: { min: -L, max: L, label: 'inches down / up' },
    xTicks: 4, yTicks: 4,
    circles: [vital ? { x: 0, y: 0, r: vital, cls: 'vital' } : null, { x: gs.mpiX, y: gs.mpiZ, r: gs.r90, cls: 'r90' }].filter(Boolean),
    hlines: [{ y: 0, cls: 'zero' }], vlines: [{ x: 0, cls: 'zero' }],
    dots: shots.map((q) => ({ x: q.y, y: q.z, r: 2.2, cls: vital && Math.hypot(q.y, q.z) > vital ? 'out' : '' })),
  });
  return { id: 'group', title: `${shots.length} shot group`, status, value, unit, short, bar: vital ? { min: 60, max: 100, gold: [95, 100], good: [85, 100], v: gs.inVital } : null, nums, chart: c, why: 'Every shot is a full 3D flight with random aim, speed, tune, arrow to arrow and wind errors from the Shot simulator settings. Gold circle is the vital zone, dashed circle holds 90% of shots.', move: 'Change shooter skill, tune and distance on the Shot simulator tab.' };
}

// ---------------------------------------------------------------------------
export function buildGauges(R, st) {
  const Z = zones(R, st);
  const out = [];
  const safe = (fn) => { try { out.push(fn(R, st, Z)); } catch (e) { console.error(e); } };
  safe(flexGauge); safe(weightGauge); safe(focGauge); safe(energyGauge); safe(trajGauge); safe(windGauge); safe(steerGauge); safe(spinGauge);
  return { Z, list: out };
}

function miniBar(b) {
  if (!b) return '<span class="gs-bar empty"></span>';
  const P = (v) => Math.max(0, Math.min(100, ((Math.min(b.max, Math.max(b.min, v)) - b.min) / (b.max - b.min)) * 100));
  const z = (r, cls) => r ? `<i class="z ${cls}" style="left:${P(r[0])}%;width:${Math.max(0, P(r[1]) - P(r[0]))}%"></i>` : '';
  return `<span class="gs-bar">${z(b.good, 'good')}${z(b.gold, 'gold')}<b style="left:${P(b.v)}%"></b></span>`;
}
export function stripHtml(g) {
  return `<button class="gs-row ${g.status}" data-g="${g.id}" title="${esc(STATUS[g.status])}: ${esc(g.short || '')}">
    <span class="gs-top"><span class="gs-name">${esc(g.title)}</span><span class="gs-val">${esc(g.value)}<small>${esc(g.unit || '')}</small></span></span>
    ${miniBar(g.bar)}
    <span class="gs-note">${esc(g.short || '')}</span></button>`;
}
export function cardHtml(g) {
  return `<article class="gcard ${g.status}" id="g-${g.id}">
    <header><h4>${esc(g.title)}</h4><span class="gstat">${STATUS[g.status]}</span></header>
    <div class="gbig">${esc(g.value)} <small>${esc(g.unit || '')}</small></div>
    ${g.chart || ''}
    ${g.chart2 ? `<p class="gsub">${esc(g.chart2Title || '')}</p>${g.chart2}` : ''}
    <table class="gnums">${g.nums.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
    ${g.why ? `<p class="gwhy">${esc(g.why)}</p>` : ''}${g.move ? `<p class="gmove">${esc(g.move)}</p>` : ''}
  </article>`;
}
export function renderGauges(stripEl, gridEl, G, group) {
  const list = group ? [...G.list, group] : G.list;
  if (stripEl) stripEl.innerHTML = `<div class="gs-head"><b>Sweet spots</b><span>gold = right for your bow and use</span></div>` + list.map(stripHtml).join('');
  if (gridEl) gridEl.innerHTML = list.map(cardHtml).join('');
}
export function renderGroupOnly(stripEl, gridEl, g) {
  const row = stripEl && stripEl.querySelector('[data-g="group"]');
  const html = stripHtml(g);
  if (row) row.outerHTML = html; else if (stripEl) stripEl.insertAdjacentHTML('beforeend', html);
  const card = gridEl && gridEl.querySelector('#g-group');
  if (card) card.outerHTML = cardHtml(g); else if (gridEl) gridEl.insertAdjacentHTML('beforeend', cardHtml(g));
}
export { GR_G };
