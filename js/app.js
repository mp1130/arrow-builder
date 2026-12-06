// Arrow Lab app: inputs, results, tabs, simulator UI, optimizer UI, compare, library.
import { SHAFTS, FRONT, NOCKS, VANES, WRAPS, INSERT_GLUES, FLETCH_GLUES, POINT_TYPES, POINT_GROUPS, POINT_WEIGHTS, BOW_TYPES, PURPOSES, RULES, KE_CLASSES, FACES, DEFAULT_STATE } from './data.js';
import { compute, getShaft, getPurpose, getBowType, getFront, getNock, getVane, getPointType, GR_G, targetsFor, byId, applyPointType, cutFor } from './physics.js';
import { optimize, applyShaft, shaftFitsUse } from './optimizer.js';
import { prepare, runShots, groupStats, attribution, windDrift, DEFAULT_SIM, SKILL, TUNE, ALIGN, RANGE } from './sim.js';
import { buildGauges, renderGauges, renderGroupOnly, groupGauge } from './gauges.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clone = (o) => JSON.parse(JSON.stringify(o));
const f1 = (x, d = 1) => (x == null || !isFinite(x) ? 'n/a' : Number(x).toFixed(d));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const STORE = 'arrowlab.state.v1', BUILDS = 'arrowlab.builds.v1';
let state = loadState();
let sim = { ...DEFAULT_SIM };
let R = null;
let viewer = null;
let activeTab = 'viewer';
let simStale = true;

function deepMerge(base, add) {
  const out = clone(base);
  for (const k in add || {}) {
    if (add[k] && typeof add[k] === 'object' && !Array.isArray(add[k]) && typeof out[k] === 'object') out[k] = deepMerge(out[k], add[k]);
    else out[k] = add[k];
  }
  return out;
}
function loadState() {
  try {
    const m = location.hash.match(/#b=([^&]+)/);
    if (m) {
      const json = decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))));
      return deepMerge(DEFAULT_STATE, JSON.parse(json));
    }
  } catch (e) { console.warn('bad share link', e); }
  try { const s = localStorage.getItem(STORE); if (s) return deepMerge(DEFAULT_STATE, JSON.parse(s)); } catch (e) { /* storage off */ }
  return clone(DEFAULT_STATE);
}
function saveState() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* ignore */ } }
function shareLink() {
  const b = btoa(unescape(encodeURIComponent(JSON.stringify(state)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return location.origin + location.pathname + '#b=' + b;
}
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200);
}
const getPath = (o, p) => p.split('.').reduce((a, k) => (a ? a[k] : undefined), o);
const setPath = (o, p, v) => { const ks = p.split('.'); let a = o; for (let i = 0; i < ks.length - 1; i++) a = a[ks[i]]; a[ks[ks.length - 1]] = v; };

// ---------------------------------------------------------------------------
// Input panel
// ---------------------------------------------------------------------------
function num(path, label, o = {}) {
  const v = getPath(state, path);
  return `<label class="f"><span>${label}${o.help ? ` <i class="q" title="${esc(o.help)}">?</i>` : ''}</span>
    <input type="number" data-path="${path}" data-t="num" value="${v}" ${o.min != null ? `min="${o.min}"` : ''} ${o.max != null ? `max="${o.max}"` : ''} step="${o.step || 'any'}" ${o.list ? `list="${o.list}"` : ''}>${o.unit ? `<em>${o.unit}</em>` : ''}</label>`;
}
function sel(path, label, options, o = {}) {
  const v = String(getPath(state, path));
  const opts = options.map((x) => {
    if (x.group) return `<optgroup label="${esc(x.group)}">${x.items.map((y) => `<option value="${esc(y.v)}" ${String(y.v) === v ? 'selected' : ''}>${esc(y.l)}</option>`).join('')}</optgroup>`;
    return `<option value="${esc(x.v)}" ${String(x.v) === v ? 'selected' : ''}>${esc(x.l)}</option>`;
  }).join('');
  return `<label class="f ${o.wide ? 'wide' : ''}"><span>${label}${o.help ? ` <i class="q" title="${esc(o.help)}">?</i>` : ''}</span><select data-path="${path}" data-t="${o.t || 'str'}">${opts}</select></label>`;
}
function chk(path, label) {
  const v = !!getPath(state, path);
  return `<label class="f chk"><input type="checkbox" data-path="${path}" data-t="bool" ${v ? 'checked' : ''}><span>${label}</span></label>`;
}
function color(path, label) {
  return `<label class="f"><span>${label}</span><input type="color" data-path="${path}" data-t="str" value="${getPath(state, path)}"></label>`;
}
function section(id, title, body, open = true) {
  return `<details class="sec" ${open ? 'open' : ''} id="sec-${id}"><summary>${title}</summary><div class="grid">${body}</div></details>`;
}
const srcTag = (src) => (src === 'mfr' ? '' : src === 'typ' ? ' (typical)' : ' (estimate)');

function partOptions(list, sys, kindFilter) {
  const fits = [], other = [];
  for (const p of list) {
    if (kindFilter && !kindFilter.includes(p.kind) && p.id !== 'none') continue;
    const item = { v: p.id, l: `${p.label}${p.gr ? `, ${p.gr} gr` : ''}${srcTag(p.src)}` };
    if (p.id === 'none' || p.sys.includes('any') || p.sys.includes(sys)) fits.push(item); else other.push(item);
  }
  const out = [{ group: 'Fits this shaft', items: fits }];
  if (other.length) out.push({ group: 'Other systems (check fit)', items: other });
  return out;
}

function recommendedSpine(sh) {
  let best = null;
  for (const size of sh.sizes) {
    const st = applyShaft(clone(state), sh, size);
    const r = compute(st, { quick: true }).spine.ratio;
    if (r == null) continue;
    const d = Math.abs(Math.log(r) - Math.log(0.97));
    if (!best || d < best.d) best = { d, spine: size.spine };
  }
  return best ? best.spine : sh.sizes[0].spine;
}

function renderInputs() {
  const st = state, bt = getBowType(st.bow.type), sh = getShaft(st.arrow.shaftId);
  const P = getPurpose(st.purpose);
  const bows = BOW_TYPES.map((b) => ({ v: b.id, l: b.label }));
  let bow = sel('bow.type', 'Bow type', bows);
  bow += num('bow.drawWeight', bt.xbow ? 'Draw weight' : bt.trad ? 'Draw weight at your draw' : 'Draw weight (peak)', { unit: 'lb', min: 10, max: 200, step: 0.5 });
  if (!bt.xbow) bow += num('bow.drawLength', 'Draw length', { unit: 'in', min: 20, max: 34, step: 0.25, help: 'AMO draw length: from the nock groove to the pivot point of the grip plus 1.75 in.' });
  if (st.bow.type === 'compound') bow += num('bow.ibo', 'IBO speed rating', { unit: 'fps', min: 200, max: 380, step: 1, help: 'The speed your bow maker lists (IBO or ATA).' });
  if (!bt.xbow) bow += num('bow.braceHeight', 'Brace height', { unit: 'in', min: 4, max: 11, step: 0.125 });
  if (!bt.xbow) bow += num('bow.stringExtras', 'String extras', { unit: 'gr', min: 0, max: 60, step: 1, help: 'Peep, D-loop, nock sets, silencers on the string. Each 3 gr costs about 1 fps.' });
  if (!bt.xbow) bow += sel('bow.release', 'Release', [{ v: 'release', l: 'Release aid' }, { v: 'fingers', l: 'Fingers' }]);
  if (bt.xbow) bow += num('bow.xbowSpeed', 'Rated speed', { unit: 'fps', min: 200, max: 500 }) + num('bow.xbowBolt', 'Rated with bolt of', { unit: 'gr', min: 250, max: 700 });
  bow += chk('bow.chronoOn', 'I chronographed it');
  if (st.bow.chronoOn) bow += num('bow.chronoFps', 'Measured speed', { unit: 'fps', min: 100, max: 500 }) + num('bow.chronoGr', 'With arrow weight', { unit: 'gr', min: 150, max: 1200 });

  const groups = [['hunt', 'Hunting'], ['trad', 'Traditional'], ['target', 'Target'], ['3d', '3D'], ['xbow', 'Crossbow']];
  const purposes = groups.map(([g, l]) => ({ group: l, items: PURPOSES.filter((p) => p.group === g).map((p) => ({ v: p.id, l: p.label })) }));
  const tg = targetsFor(P, bt);
  let use = sel('purpose', 'What it is for', purposes, { wide: true });
  use += `<p class="note wide">${tg.gpp && tg.gpp[2] ? `Targets: ${tg.gpp[0]} to ${tg.gpp[2]} gr/lb (ideal ${tg.gpp[1]}), ` : ''}FOC ${tg.foc[0]} to ${tg.foc[1]}%${P.ke ? `, ${P.ke}+ ft-lb` : ''}${P.mom ? `, ${P.mom}+ momentum` : ''}${P.weightMin ? `, ${P.weightMin}+ gr total` : ''}${P.rules ? `. Rules: ${P.rules.map((k) => RULES[k].label).join(', ')}` : ''}.</p>`;

  const brands = [...new Set(SHAFTS.map((s) => s.brand))];
  const brandOpts = brands.map((b) => ({ v: b, l: b }));
  const models = SHAFTS.filter((s) => s.brand === sh.brand).map((s) => ({ v: s.id, l: s.model + (shaftFitsUse(s, P, bt) || s.custom ? '' : ' (not typical for this use)') }));
  const rec = sh.custom ? null : recommendedSpine(sh);
  const sizes = sh.sizes.map((z) => ({ v: z.spine, l: `${z.label ? z.label + ' / ' : ''}${z.spine || ''}${z.spine ? ' spine' : ''}, ${z.gpi} gpi, ${z.od.toFixed(3)} in OD${z.odEst ? ' (est)' : ''}${z.spine === rec ? '   << best match' : ''}` }));
  let shaft = `<label class="f"><span>Brand</span><select data-ui="brand">${brandOpts.map((b) => `<option ${b.v === sh.brand ? 'selected' : ''}>${esc(b.v)}</option>`).join('')}</select></label>`;
  shaft += sel('arrow.shaftId', 'Model', models, { wide: true });
  if (!sh.custom) shaft += sel('arrow.spine', 'Spine size', sizes, { wide: true, t: 'num' });
  if (sh.custom && !sh.wood) shaft += num('arrow.customSpine', 'Spine (deflection x 1000)', { min: 150, max: 2000, step: 5 }) + num('arrow.customGpi', 'GPI', { unit: 'gr/in', min: 3, max: 30, step: 0.1 }) + num('arrow.customOd', 'Outside diameter', { unit: 'in', min: 0.15, max: 0.45, step: 0.001 }) + num('arrow.customId', 'Inside diameter', { unit: 'in', min: 0.1, max: 0.4, step: 0.001 });
  if (sh.wood) shaft += num('arrow.woodLbs', 'Wood spine', { unit: 'lb', min: 20, max: 120, step: 5 }) + num('arrow.customGpi', 'GPI', { unit: 'gr/in', min: 5, max: 20, step: 0.1 }) + num('arrow.customOd', 'Diameter', { unit: 'in', min: 0.25, max: 0.4, step: 0.001 });
  shaft += num('arrow.length', 'Arrow length', { unit: 'in', min: 14, max: 34, step: 0.125, help: 'Measured from the bottom of the nock groove to the end of the shaft (not counting the point). This is the length spine charts use.' });
  if (R) shaft += `<p class="note wide">Carbon length to cut: <b>${f1(R.B.Lc, 2)} in</b>. Straightness ${esc(sh.straight)}, weight tolerance +/- ${sh.wtTol} gr. Specs: ${esc(sh.src)}.</p>`;

  const pts = POINT_GROUPS.map(([g, l]) => ({ group: l, items: POINT_TYPES.filter((p) => p.group === g).map((p) => ({ v: p.id, l: `${p.label}${p.weights && p.cat !== 'field' ? ` (${p.weights.join(', ')} gr)` : ''}` })) }));
  const pt = getPointType(st.front.pointType);
  let front = sel('front.pointType', 'Point / broadhead', pts, { wide: true });
  front += num('front.pointGr', pt.cat === 'field' ? 'Point weight' : 'Head weight', { unit: 'gr', min: 20, max: 400, step: 5, list: 'ptw' });
  if (pt.bevel) front += sel('front.bevel', 'Bevel', [{ v: 'right', l: 'Right bevel (turns clockwise)' }, { v: 'left', l: 'Left bevel (turns counterclockwise)' }]);
  if (pt.src && pt.src !== 'typ') front += `<p class="note wide">${esc(pt.label)}: ${esc(pt.src)}.${pt.lenEst ? ' Length is estimated, set Head length to match yours.' : ''}</p>`;
  if (['fixed', 'mech', 'blunt', 'judo'].includes(pt.cat)) front += num('front.cut', pt.cat === 'blunt' ? 'Blunt diameter' : 'Cutting diameter', { unit: 'in', min: 0.4, max: 3, step: 0.0625 });
  if (pt.cat === 'fixed' || pt.cat === 'mech') front += num('front.headLen', 'Head length', { unit: 'in', min: 0.8, max: 3.5, step: 0.05, help: 'From the shoulder that sits on the insert to the tip. Check the maker specs or measure yours.' }) + num('front.bladeLen', 'Blade length', { unit: 'in', min: 0.4, max: 3, step: 0.05, help: 'Length of the cutting edge along the ferrule.' });
  front += sel('front.insertId', 'Insert / outsert / half-out', partOptions(FRONT, sh.system, ['insert', 'halfout', 'outsert']), { wide: true });
  front += num('front.insertGr', 'Insert weight', { unit: 'gr', min: 0, max: 300, step: 0.5 }) + num('front.insertLen', 'Insert length', { unit: 'in', min: 0, max: 3, step: 0.05 });
  front += sel('front.insertGlue', 'Insert glue', INSERT_GLUES.map((g) => ({ v: g.id, l: `${g.label}${g.gr ? `, about ${g.gr} gr` : ''}` })));
  front += sel('front.collarId', 'Impact collar', partOptions(FRONT, sh.system, ['collar']), { wide: true }) + num('front.collarGr', 'Collar weight', { unit: 'gr', min: 0, max: 60, step: 0.5 });
  front += sel('front.footerId', 'Footer', partOptions(FRONT, sh.system, ['footer']), { wide: true }) + num('front.footerGr', 'Footer weight', { unit: 'gr', min: 0, max: 100, step: 0.5 }) + num('front.footerLen', 'Footer length', { unit: 'in', min: 0, max: 8, step: 0.25 });
  front += sel('front.weightId', 'Added front weight', partOptions(FRONT, sh.system, ['weight']), { wide: true }) + num('front.weightGr', 'Added weight', { unit: 'gr', min: 0, max: 200, step: 1 });

  const nocks = partOptions(NOCKS, sh.system);
  let rear = sel('rear.nockId', 'Nock', nocks, { wide: true });
  rear += num('rear.nockGr', 'Nock weight', { unit: 'gr', min: 0, max: 40, step: 0.1 }) + num('rear.nockCollarGr', 'Nock collar', { unit: 'gr', min: 0, max: 20, step: 0.1 }) + num('rear.bushingGr', 'Bushing / pin', { unit: 'gr', min: 0, max: 30, step: 0.5 });
  rear += sel('rear.wrapId', 'Wrap', WRAPS.map((w) => ({ v: w.id, l: w.label })), { wide: true }) + num('rear.wrapGr', 'Wrap weight', { unit: 'gr', min: 0, max: 30, step: 0.5 }) + num('rear.wrapLen', 'Wrap length', { unit: 'in', min: 0, max: 12, step: 0.25 });

  let fl = sel('fletch.vaneId', 'Vanes / feathers', VANES.map((v) => ({ v: v.id, l: `${v.label}, ${v.gr} gr${srcTag(v.src)}` })), { wide: true });
  fl += sel('fletch.count', 'Count', [{ v: 3, l: '3 fletch' }, { v: 4, l: '4 fletch' }], { t: 'num' });
  fl += num('fletch.gr', 'Weight each', { unit: 'gr', min: 0.5, max: 30, step: 0.1 }) + num('fletch.len', 'Length', { unit: 'in', min: 1, max: 6, step: 0.05 }) + num('fletch.h', 'Height', { unit: 'in', min: 0.2, max: 0.8, step: 0.01 });
  fl += num('fletch.offset', 'Offset', { unit: 'deg', min: 0, max: 6, step: 0.5 }) + num('fletch.helical', 'Helical', { unit: 'deg', min: 0, max: 6, step: 0.5 });
  fl += sel('fletch.hand', 'Twist direction', [{ v: 'right', l: 'Right (spins clockwise seen from behind)' }, { v: 'left', l: 'Left (spins counterclockwise seen from behind)' }], { wide: true });
  fl += num('fletch.dist', 'Rear of vane from nock groove', { unit: 'in', min: 0.25, max: 4, step: 0.125 });
  fl += sel('fletch.glue', 'Fletching glue', FLETCH_GLUES.map((g) => ({ v: g.id, l: g.label })));
  fl += color('fletch.cock', 'Cock vane / nock color') + color('fletch.color', 'Hen vane color');

  let env = num('env.altitudeFt', 'Altitude', { unit: 'ft', min: -500, max: 14000, step: 100 }) + num('env.tempF', 'Temperature', { unit: 'F', min: -30, max: 120, step: 1 });
  env += num('env.sightHeight', 'Peep height above arrow', { unit: 'in', min: 1, max: 8, step: 0.125, help: 'Distance from your eye (peep) down to the arrow at full draw. Sets the trajectory and pin gaps.' });
  env += num('env.eyeToPin', 'Eye to sight pin', { unit: 'in', min: 20, max: 48, step: 0.5 }) + num('env.zeroYd', 'Sighted in at', { unit: 'yd', min: 5, max: 60, step: 1 }) + num('env.windMph', 'Crosswind for table', { unit: 'mph', min: 0, max: 40, step: 1 });
  env += num('extra.gr', 'Other weight', { unit: 'gr', min: 0, max: 200, step: 0.5 }) + num('extra.pos', 'at, from nock', { unit: 'in', min: 0, max: 34, step: 0.25 });

  $('#inputs').innerHTML =
    section('bow', '1. Your bow', bow) +
    section('use', '2. What it is for', use) +
    section('shaft', '3. Shaft', shaft) +
    section('front', '4. Front end: point, insert, collar, footer', front) +
    section('rear', '5. Back end: nock and wrap', rear) +
    section('fletch', '6. Fletching', fl) +
    section('env', '7. Shooting conditions and sight', env, false) +
    `<datalist id="ptw">${(pt.weights || POINT_WEIGHTS).map((w) => `<option value="${w}">`).join('')}</datalist>`;
}

// side effects when a structural value changes
function applyChange(path, v) {
  const st = state;
  if (path === 'bow.type') {
    const bt = getBowType(v);
    st.bow.braceHeight = bt.brace || st.bow.braceHeight;
    if (bt.trad) { st.bow.release = 'fingers'; if (getPurpose(st.purpose).group === 'hunt') st.purpose = 'trad_hunt'; if (st.bow.drawWeight > 70) st.bow.drawWeight = 50; st.bow.stringExtras = 4; }
    if (v === 'compound') { st.bow.release = 'release'; if (st.purpose === 'trad_hunt' || st.purpose === 'xbow_hunt') st.purpose = 'whitetail'; st.bow.stringExtras = 10; if (st.bow.drawWeight > 90) st.bow.drawWeight = 65; }
    if (bt.xbow) {
      st.purpose = 'xbow_hunt'; st.arrow.length = 20;
      const sh = getShaft('e_9mm'); applyShaft(st, sh, sh.sizes[0]);
      st.front.pointGr = 100; applyPointType(st, 'g5_montec'); st.fletch.vaneId = 'bohning_blazer'; setVane(st, 'bohning_blazer');
      st.bow.drawWeight = 150;
    } else if (getShaft(st.arrow.shaftId).system === 'xbow') {
      const sh = getShaft('e_axis5'); st.arrow.length = 28.5; applyShaft(st, sh, sh.sizes[3]);
      st.arrow.spine = recommendedSpine(sh); applyShaft(st, sh, sh.sizes.find((z) => z.spine === st.arrow.spine));
    }
  }
  if (path === 'bow.type' && !getShaft(st.arrow.shaftId).custom) {
    const sh = getShaft(st.arrow.shaftId);
    const sp = recommendedSpine(sh);
    applyShaft(st, sh, sh.sizes.find((z) => z.spine === sp) || sh.sizes[0]);
  }
  if (path === 'purpose') {
    const P = getPurpose(v);
    if ((P.group === 'target' || P.group === '3d') && getPointType(st.front.pointType).cat !== 'field') { st.front.pointGr = 100; applyPointType(st, 'field', true); }
  }
  if (path === 'arrow.shaftId') {
    const sh = getShaft(v);
    if (sh.custom) { st.front.insertId = sh.defInsert; const ins = getFront(sh.defInsert); st.front.insertGr = ins.gr; st.front.insertLen = ins.len; setNock(st, sh.defNock); }
    else { const sp = recommendedSpine(sh); applyShaft(st, sh, sh.sizes.find((z) => z.spine === sp) || sh.sizes[0]); }
  }
  if (path === 'arrow.spine') {
    const sh = getShaft(st.arrow.shaftId);
    const size = sh.sizes.find((z) => z.spine === +v);
    if (size && size.outsertGr && st.front.insertId === 'be_xout') st.front.insertGr = size.outsertGr;
  }
  if (path === 'front.insertId') { const p = getFront(v); st.front.insertGr = p.gr; st.front.insertLen = p.len; }
  if (path === 'front.collarId') st.front.collarGr = getFront(v).gr;
  if (path === 'front.footerId') { const p = getFront(v); st.front.footerGr = p.gr; st.front.footerLen = p.len || 2; }
  if (path === 'front.weightId') st.front.weightGr = getFront(v).gr;
  if (path === 'front.pointType') applyPointType(st, v);
  if (path === 'front.pointGr') { const p = getPointType(st.front.pointType); if (p.cutBy) st.front.cut = cutFor(p, v); }
  if (path === 'rear.nockId') setNock(st, v);
  if (path === 'rear.wrapId') { const w = byId(WRAPS, v); st.rear.wrapGr = w.gr; st.rear.wrapLen = w.len || 4; }
  if (path === 'fletch.vaneId') setVane(st, v);
}
function setNock(st, id) { const n = getNock(id); st.rear.nockId = id; st.rear.nockGr = n.gr; st.rear.nockCollarGr = n.collarGr || 0; st.rear.bushingGr = n.bushingGr || 0; }
function setVane(st, id) { const v = getVane(id); st.fletch.vaneId = id; st.fletch.len = v.len; st.fletch.h = v.h; st.fletch.gr = v.gr; st.fletch.profile = v.profile; st.fletch.mat = v.mat; if (v.mat === 'spin') { st.fletch.offset = 0; st.fletch.helical = 0; } }

const STRUCTURAL = new Set(['bow.type', 'purpose', 'arrow.shaftId', 'arrow.spine', 'front.pointType', 'front.pointGr', 'front.insertId', 'front.collarId', 'front.footerId', 'front.weightId', 'rear.nockId', 'rear.wrapId', 'fletch.vaneId', 'bow.chronoOn', 'fletch.count']);

function bindInputs() {
  const panel = $('#inputs');
  const handler = (e) => {
    const t = e.target;
    if (t.dataset.ui === 'brand') {
      const sh = SHAFTS.find((s) => s.brand === t.value);
      setPath(state, 'arrow.shaftId', sh.id); applyChange('arrow.shaftId', sh.id);
      renderInputs(); schedule(); return;
    }
    const path = t.dataset.path;
    if (!path) return;
    let v = t.dataset.t === 'num' ? parseFloat(t.value) : t.dataset.t === 'bool' ? t.checked : t.value;
    if (t.dataset.t === 'num' && !isFinite(v)) return;
    setPath(state, path, v);
    if (STRUCTURAL.has(path)) { applyChange(path, v); if (e.type === 'change') renderInputs(); }
    schedule();
  };
  panel.addEventListener('input', (e) => { if (e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') handler(e); });
  panel.addEventListener('change', (e) => { if (e.target.tagName === 'SELECT' || e.target.type === 'checkbox' || e.target.type === 'color') handler(e); });
}

let timer = null;
function schedule() { clearTimeout(timer); timer = setTimeout(recompute, 120); }

// ---------------------------------------------------------------------------
// Recompute and render
// ---------------------------------------------------------------------------
function recompute() {
  try {
    R = compute(state);
    const drift = windDrift(R, +state.env.windMph);
    R.table.forEach((row, i) => { if (drift[i] != null) row.drift = drift[i]; });
  } catch (e) { console.error(e); return; }
  saveState();
  renderKPIs();
  if (viewer) viewer.update(R, state);
  renderSweetSpots();
  renderWeight(); renderFlight(); renderAdvice(); renderPrint();
  const note = $('#sec-shaft .note');
  if (note) note.innerHTML = `Carbon length to cut: <b>${f1(R.B.Lc, 2)} in</b>. Straightness ${esc(R.sh.shaft.straight)}, weight tolerance +/- ${R.sh.shaft.wtTol} gr. Specs: ${esc(R.sh.shaft.src)}.`;
  simStale = true;
  if (activeTab === 'sim') scheduleSim();
}

function band(v, lo, hi) { return v < lo ? 'warn' : v > hi ? 'warn' : 'good'; }
function renderKPIs() {
  const P = R.P, bt = R.bt, tg = R.targets;
  const sp = R.spine;
  const tiles = [];
  tiles.push({ k: 'Total weight', v: `${f1(R.total, 1)} gr`, s: `${f1(R.grams, 2)} g`, c: P.weightMin && R.total < P.weightMin ? 'warn' : 'neutral' });
  if (!bt.xbow) tiles.push({ k: 'Grains per pound', v: f1(R.gpp, 2), s: `target ${tg.gpp[0]} to ${tg.gpp[2]}`, c: !bt.trad && R.gpp < 5 ? 'bad' : band(R.gpp, tg.gpp[0], tg.gpp[2]) });
  tiles.push({ k: 'FOC', v: `${f1(R.foc, 1)}%`, s: `balance ${f1(R.bp, 2)} in from nock`, c: band(R.foc, tg.foc[0], tg.foc[1]) });
  tiles.push({ k: 'Spine match', v: sp.verdict.label.split(' (')[0], s: sp.ratio != null ? `${(R.sh.defl * 1000).toFixed(0)} vs ~${Math.round(sp.req.defl * 1000)} needed` : 'n/a', c: sp.verdict.cls, meter: sp.ratio });
  tiles.push({ k: 'Speed', v: `${f1(R.v0, 0)} fps`, s: state.bow.chronoOn ? 'from your chrono' : 'predicted', c: 'neutral' });
  tiles.push({ k: 'Kinetic energy', v: `${f1(R.ke, 1)} ft-lb`, s: R.keClass.label.split(' (')[0], c: P.ke ? (R.ke >= P.ke ? 'good' : 'warn') : 'neutral' });
  tiles.push({ k: 'Momentum', v: f1(R.mom, 3), s: 'slug ft/s', c: P.mom ? (R.mom >= P.mom ? 'good' : 'warn') : 'neutral' });
  if (R.stab) tiles.push({ k: R.pt.cat === 'field' ? 'Flight stability' : 'Broadhead steering', v: R.pt.cat === 'field' ? (R.stab.margin > 0 ? 'Stable' : 'Unstable') : R.stab.risk, s: `ratio ${f1(R.stab.ratio, 2)}, margin ${f1(R.stab.margin, 1)} in`, c: R.stab.margin <= 0 ? 'bad' : R.stab.risk === 'Low' ? 'good' : R.stab.risk === 'Moderate' ? 'warn' : 'bad' });
  $('#kpis').innerHTML = tiles.map((t) => `<div class="kpi ${t.c}"><div class="k">${t.k}</div><div class="v">${t.v}</div><div class="s">${esc(t.s)}</div>${t.meter != null ? spineMeter(t.meter) : ''}</div>`).join('');
}
function spineMeter(r) {
  const pos = Math.max(0, Math.min(100, ((Math.log(r) + 0.3) / 0.6) * 100));
  return `<div class="meter" title="left = stiff, right = weak"><span class="zone"></span><i style="left:${pos}%"></i></div>`;
}

// ---------------------------------------------------------------------------
// Weight and balance tab
// ---------------------------------------------------------------------------
function balanceSvg() {
  const W = 900, H = 190, pad = 30;
  const L = R.L, tip = L + (R.pt.len || 0.8);
  const x0 = -0.6;
  const sx = (x) => pad + ((x - x0) / (tip + 0.4 - x0)) * (W - 2 * pad);
  const y = 92;
  const od = Math.max(5, R.sh.od * 26);
  let s = `<svg viewBox="0 0 ${W} ${H}" class="bal">`;
  s += `<line x1="${sx(0)}" y1="${y + 46}" x2="${sx(L)}" y2="${y + 46}" class="axis"/>`;
  for (let i = 0; i <= Math.floor(L); i += 2) s += `<line x1="${sx(i)}" y1="${y + 42}" x2="${sx(i)}" y2="${y + 50}" class="axis"/><text x="${sx(i)}" y="${y + 64}" class="tk">${i}</text>`;
  s += `<rect x="${sx(R.B.x0)}" y="${y - od / 2}" width="${sx(L) - sx(R.B.x0)}" height="${od}" rx="2" class="shaft"/>`;
  const fl = state.fletch;
  s += `<path d="M${sx(fl.dist)} ${y - od / 2} L${sx(fl.dist)} ${y - od / 2 - 22} L${sx(fl.dist + fl.len)} ${y - od / 2} Z" class="vane"/>`;
  s += `<path d="M${sx(fl.dist)} ${y + od / 2} L${sx(fl.dist)} ${y + od / 2 + 22} L${sx(fl.dist + fl.len)} ${y + od / 2} Z" class="vane"/>`;
  s += `<path d="M${sx(L)} ${y - od / 2} L${sx(tip)} ${y} L${sx(L)} ${y + od / 2} Z" class="pt"/>`;
  s += `<rect x="${sx(-0.25)}" y="${y - od / 2}" width="${sx(R.B.x0) - sx(-0.25)}" height="${od}" class="nock"/>`;
  const maxG = Math.max(...R.parts.map((p) => p.gr));
  const sorted = [...R.parts].sort((a, b) => b.gr - a.gr);
  for (const p of sorted) {
    const rr = 3 + 22 * Math.sqrt(p.gr / maxG);
    s += `<circle cx="${sx(p.x)}" cy="${y}" r="${rr}" class="mass m-${p.group}"><title>${esc(p.label)}: ${f1(p.gr, 1)} gr at ${f1(p.x, 2)} in</title></circle>`;
  }
  const bp = sx(R.bp), c = sx(L / 2);
  s += `<path d="M${bp} ${y + od / 2 + 4} l-11 20 h22 Z" class="fulcrum"/>`;
  s += `<line x1="${c}" y1="${y - 40}" x2="${c}" y2="${y + 30}" class="center"/><text x="${c}" y="${y - 70}" class="lab">center ${f1(L / 2, 2)} in</text>`;
  s += `<line x1="${c}" y1="${y - 36}" x2="${bp}" y2="${y - 36}" class="foc"/><line x1="${bp}" y1="${y - 40}" x2="${bp}" y2="${y - 4}" class="foc"/><text x="${(c + bp) / 2}" y="${y - 44}" class="lab foc-t">FOC ${f1(R.foc, 1)}%</text>`;
  s += `<text x="${bp}" y="${y + od / 2 + 40}" class="lab bp-t">balance ${f1(R.bp, 2)} in</text>`;
  s += '</svg>';
  return s;
}
function renderWeight() {
  const rows = [...R.parts].sort((a, b) => b.x - a.x).map((p) => `<tr><td><span class="dot m-${p.group}"></span>${esc(p.label)}</td><td>${f1(p.gr, 1)}</td><td>${f1(p.gr * GR_G, 2)}</td><td>${f1((p.gr / R.total) * 100, 1)}%</td><td>${f1(p.x, 2)}</td></tr>`).join('');
  const glue = R.parts.filter((p) => p.group === 'glue').reduce((a, p) => a + p.gr, 0);
  const focRows = R.focTargets.map((q) => `<li>FOC ${f1(q.foc, 1)}%: about <b>${q.point ? Math.round(q.point) + ' gr' : 'not reachable'}</b> point with this insert</li>`).join('');
  $('#tab-weight').innerHTML = `
    <div class="card"><h3>Balance</h3>${balanceSvg()}
      <p class="muted">Circle size = weight. Orange triangle is where the arrow balances. FOC compares the balance point with the middle of the arrow, measured from the nock groove to the end of the shaft (AMO method).</p></div>
    <div class="cols">
      <div class="card"><h3>Weight breakdown</h3>
        <table class="tbl"><thead><tr><th>Part</th><th>Grains</th><th>Grams</th><th>Share</th><th>From nock (in)</th></tr></thead><tbody>${rows}</tbody>
        <tfoot><tr><td>Total</td><td>${f1(R.total, 1)}</td><td>${f1(R.grams, 2)}</td><td>100%</td><td>BP ${f1(R.bp, 2)}</td></tr></tfoot></table>
        <p class="muted">Glue adds about ${f1(glue, 1)} gr here. Glue amounts are typical numbers, so weigh a finished arrow on a grain scale and enter the difference as "Other weight" if you want it exact.</p>
      </div>
      <div class="card"><h3>Dial in FOC</h3><ul class="list">${focRows}</ul>
        <p class="muted">Front weight on the shaft (point, insert, collar): <b>${f1(R.frontGr, 0)} gr</b>. Back end (nock, vanes, wrap, glue): <b>${f1(R.rearGr, 0)} gr</b>. Heavier points raise FOC but make the arrow act weaker, so recheck spine after changing them.</p>
        <h3>Cut and build</h3>
        <ul class="list"><li>Arrow length (nock groove to end of shaft): <b>${f1(R.L, 3)} in</b></li><li>Carbon to cut: <b>${f1(R.B.Lc, 3)} in</b></li>
        <li>Overall with point: <b>${f1(R.L + (R.pt.len || 0), 2)} in</b></li><li>Shaft alone: ${f1(R.parts[0].gr, 1)} gr (${R.sh.gpi} gpi)</li></ul>
      </div>
    </div>`;
}

// ---------------------------------------------------------------------------
// Flight tab
// ---------------------------------------------------------------------------
function lineChart({ series, w = 640, h = 260, xl = '', yl = '', yBand = null, zero = false }) {
  const pad = { l: 46, r: 14, t: 14, b: 34 };
  let xs = [], ys = [];
  series.forEach((s) => s.pts.forEach(([x, y]) => { xs.push(x); ys.push(y); }));
  if (yBand) ys.push(yBand[0], yBand[1]);
  if (zero) ys.push(0);
  let xmin = Math.min(...xs), xmax = Math.max(...xs), ymin = Math.min(...ys), ymax = Math.max(...ys);
  if (ymax === ymin) { ymax += 1; ymin -= 1; }
  const yr = ymax - ymin; ymin -= yr * 0.06; ymax += yr * 0.06;
  const X = (x) => pad.l + ((x - xmin) / (xmax - xmin || 1)) * (w - pad.l - pad.r);
  const Y = (y) => h - pad.b - ((y - ymin) / (ymax - ymin)) * (h - pad.t - pad.b);
  const nice = (span) => { const p = Math.pow(10, Math.floor(Math.log10(span / 5))); return [1, 2, 5, 10].map((m) => m * p).find((s) => span / s <= 6) || p * 10; };
  let s = `<svg viewBox="0 0 ${w} ${h}" class="chart">`;
  const ys2 = nice(ymax - ymin);
  for (let v = Math.ceil(ymin / ys2) * ys2; v <= ymax; v += ys2) s += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${pad.l - 6}" y="${Y(v) + 4}" class="tk" text-anchor="end">${+v.toFixed(2)}</text>`;
  const xs2 = nice(xmax - xmin);
  for (let v = Math.ceil(xmin / xs2) * xs2; v <= xmax; v += xs2) s += `<text x="${X(v)}" y="${h - pad.b + 16}" class="tk" text-anchor="middle">${+v.toFixed(1)}</text>`;
  if (yBand) s += `<rect x="${pad.l}" width="${w - pad.l - pad.r}" y="${Y(yBand[1])}" height="${Y(yBand[0]) - Y(yBand[1])}" class="band"/>`;
  if (zero) s += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${Y(0)}" y2="${Y(0)}" class="zero"/>`;
  series.forEach((sr) => {
    s += `<polyline points="${sr.pts.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(' ')}" class="ln" style="stroke:${sr.color}"/>`;
  });
  s += `<text x="${(pad.l + w - pad.r) / 2}" y="${h - 4}" class="ax" text-anchor="middle">${xl}</text><text x="12" y="${pad.t + 4}" class="ax">${yl}</text>`;
  const lg = series.map((sr, i) => `<tspan dx="${i ? 14 : 0}" fill="${sr.color}">${sr.name}</tspan>`).join('');
  s += `<text x="${w - pad.r}" y="${pad.t + 10}" class="lg" text-anchor="end">${lg}</text></svg>`;
  return s;
}
function renderFlight() {
  const t = R.table;
  const zero = state.env.zeroYd;
  const rows = t.map((r) => `<tr><td>${r.yd}</td><td>${f1(r.fps, 0)}</td><td>${f1(r.ke, 1)}</td><td>${f1(r.mom, 3)}</td><td>${f1(r.t, 3)}</td><td>${f1(r.drop, 1)}</td><td>${f1(r.pinGap, 3)}</td><td>${f1(r.drift, 1)}</td></tr>`).join('');
  const traj = R.trajZero.filter((q, i) => i % 4 === 0 && q.x <= 60 * 0.9144).map((q) => [q.x / 0.9144, (q.y - R.hs) / 0.0254]);
  const vital = R.face.vital;
  const vel = t.map((r) => [r.yd, r.fps]);
  const ke = t.map((r) => [r.yd, r.ke]);
  const d = R.drag;
  const dParts = [['Shaft skin friction', d.shaft], ['Point / broadhead', d.point], ['Fletching', d.vanes], ['Nock / base', d.base]];
  const dTot = d.total;
  const F = 0.5 * R.air.rho * Math.pow(R.v0 * 0.3048, 2) * dTot;
  const dBars = dParts.map(([n, v]) => `<div class="bar"><span>${n}</span><b style="width:${(v / dTot) * 100}%"></b><em>${f1((v / dTot) * 100, 0)}%</em></div>`).join('');
  const s = R.stab;
  const m1 = R.modes && R.modes.modes[0], m2 = R.modes && R.modes.modes[1];
  const rpm0 = R.spin.rpmAt(R.v0), rpm40 = R.spin.rpmAt(t[3] ? t[3].fps : R.v0);
  const modeSvg = m1 ? lineChart({ series: [{ name: 'first bending mode', color: '#ffb347', pts: m1.shape.map((q) => [q.x, q.w]) }], h: 170, xl: 'inches from nock', zero: true }) : '';
  $('#tab-flight').innerHTML = `
    <div class="card"><h3>Downrange (sighted in at ${zero} yd, ${state.env.windMph} mph crosswind)</h3>
      <table class="tbl num"><thead><tr><th>Yards</th><th>fps</th><th>KE ft-lb</th><th>Momentum</th><th>Time s</th><th>Impact vs ${zero} yd pin (in)</th><th>Pin gap from ${zero} yd pin (in)</th><th>Wind drift (in)</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="muted">Impact is where the arrow lands if you hold your ${zero} yd pin. Pin gap is how far below the ${zero} yd pin each pin sits at ${state.env.eyeToPin} in eye to pin. Wind drift comes from the full flight model, including the arrow turning into the wind.</p>
    </div>
    <div class="cols">
      <div class="card"><h3>Trajectory vs line of sight (to 60 yd)</h3>${lineChart({ series: [{ name: 'arrow path', color: '#ff8c3a', pts: traj }], xl: 'yards', yl: 'inches', yBand: vital ? [-vital, vital] : null, zero: true })}
        ${R.mpbr ? `<p>Point blank for ${R.mpbr.vital} in vitals: <b>${f1(R.mpbr.near, 0)} to ${f1(R.mpbr.far, 0)} yd</b> with one pin set at about <b>${f1(R.mpbr.zero, 0)} yd</b>. Peak rise ${f1(vital, 1)} in.</p>` : ''}
        <p class="muted">With the ${zero} yd zero the arrow peaks ${f1(R.apex, 2)} in above your aim near ${f1(R.apexYd, 0)} yd.</p></div>
      <div class="card"><h3>Speed and energy</h3>${lineChart({ series: [{ name: 'fps', color: '#58c4ff', pts: vel }, { name: 'ft-lb', color: '#ff8c3a', pts: ke }], xl: 'yards' })}
        <p class="muted">Loses about ${f1((R.v0 - t[3].fps) / 4, 1)} fps every 10 yards out to 40.</p></div>
    </div>
    <div class="cols">
      <div class="card"><h3>Air drag</h3>${dBars}
        <p class="muted">Drag at launch: ${f1(F, 2)} N (${f1(F / 4.448 * 16, 2)} oz) at ${f1(R.v0, 0)} fps. Total drag area ${f1(dTot * 1e4, 3)} cm2. Air density ${f1(R.air.rho, 3)} kg/m3 at ${state.env.altitudeFt} ft and ${state.env.tempF} F. Calibrated against published 50 yd chronograph tests (within about 1%).</p></div>
      <div class="card"><h3>Spin</h3>
        <ul class="list"><li>Fletch angle: <b>${f1(R.spin.ang, 1)} deg</b> (${state.fletch.offset} offset + ${state.fletch.helical} helical${state.fletch.mat === 'feather' ? ', feathers add natural wing curl' : ''})</li>
        <li>About <b>${f1(rpm0, 0)} rpm</b> leaving the bow, ${f1(rpm40, 0)} rpm at 40 yd</li><li>${f1(R.spin.revPerYd, 2)} turns per yard once spun up</li></ul>
        <p class="muted">Spin evens out small flaws (a slightly bent shaft, a head that is not perfectly in line), so the arrow does not plane one way. More angle = faster spin but a bit more drag.</p></div>
    </div>
    <div class="cols">
      <div class="card"><h3>Stability (center of pressure)</h3>
        <ul class="list"><li>Balance point: <b>${f1(R.bp, 2)} in</b> from nock</li><li>Aero center: <b>${f1(s.cp, 2)} in</b> from nock</li>
        <li>Static margin: <b>${f1(s.margin, 2)} in</b> (${f1(s.marginPct, 1)}% of length, ${f1(s.calibers, 0)} shaft diameters)</li>
        <li>Front to rear steering ratio: <b>${f1(s.ratio, 2)}</b> (${s.risk})</li></ul>
        <table class="tbl small"><thead><tr><th>Surface</th><th>Side force (in2 per rad)</th><th>At (in)</th></tr></thead><tbody>${s.items.map((it) => `<tr><td>${it.name}</td><td>${f1(it.N, 3)}</td><td>${f1(it.x, 1)}</td></tr>`).join('')}</tbody></table>
        <p class="muted">The aero center must sit behind the balance point for the arrow to fly point first. Broadhead blades act like small wings up front, so they pull the aero center forward and can steer the arrow. A bigger gap means more forgiving broadhead flight.</p></div>
      <div class="card"><h3>Shaft flex (archer's paradox)</h3>
        ${m1 ? `<ul class="list"><li>First bending frequency: <b>${f1(m1.f, 0)} Hz</b>${m2 ? `, second ${f1(m2.f, 0)} Hz` : ''}</li><li>Nodes (spots that do not move): ${m1.nodes.map((x) => f1(x, 1) + ' in').join(' and ')}</li><li>Shaft stiffness EI: ${f1(R.modes.EI, 2)} N m2 from the spine number</li></ul>${modeSvg}` : '<p>Not computed for crossbow bolts.</p>'}
        <p class="muted">Free-free beam model using the spine test (1.94 lb over 28 in) plus every component's weight and position. Heavier points lower the frequency and pull the front node forward. Turn on Flex in the 3D view to see it.</p></div>
    </div>`;
}

// ---------------------------------------------------------------------------
// Advice
// ---------------------------------------------------------------------------
function renderAdvice() {
  const icon = { good: 'OK', warn: '!', bad: 'X', info: 'i' };
  $('#tab-advice').innerHTML = `<div class="card"><h3>Checks for ${esc(R.P.label.toLowerCase())}</h3><div class="checks">${R.checks.map((c) => `<div class="chk-i ${c.cls}"><b class="ic">${icon[c.cls]}</b><div><h4>${esc(c.title)}</h4><p>${esc(c.text)}</p></div></div>`).join('')}</div></div>
  <div class="card"><h3>Tuning steps once it is built</h3><ol class="list">
    <li>Paper tune or bare shaft tune with field points at 6 to 10 ft. Left or right tears: move the rest (center shot) or adjust cam lean. High or low tears: adjust rest height or nock point and check cam timing.</li>
    <li>Walk back tune or French tune so the arrow drifts straight down at 20 to 60 yd.</li>
    <li>Shoot one broadhead next to field points at 30 to 40 yd. If they split, move the rest toward the broadhead (chase the broadhead) in tiny steps.</li>
    <li>Spin test every broadhead and arrow. Any wobble at the tip shows up as a flier.</li>
    <li>Weigh every finished arrow. Sort and number them, and keep the set within a few grains.</li></ol></div>`;
}

// ---------------------------------------------------------------------------
// Shot simulator
// ---------------------------------------------------------------------------
function simControls() {
  const opt = (obj, cur) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${v.label}</option>`).join('');
  const faceOpts = Object.entries(FACES).map(([k, v]) => `<option value="${k}" ${k === (sim.face || R.P.face) ? 'selected' : ''}>${v.label}</option>`).join('');
  return `<div class="simctl">
    <label class="f"><span>Distance <b id="ydv">${sim.yd}</b> yd</span><input type="range" min="10" max="100" step="5" value="${sim.yd}" data-sim="yd" data-t="num"></label>
    <label class="f"><span>Shots</span><select data-sim="shots" data-t="num">${[25, 50, 100, 250, 500, 1000].map((n) => `<option ${n === sim.shots ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="f"><span>Archer</span><select data-sim="skill">${opt(SKILL, sim.skill)}</select></label>
    <label class="f"><span>Aim error <i class="q" title="1 MOA is about 0.21 in at 20 yd and 0.42 in at 40 yd. This is the shooter: hold, release, form.">?</i></span><input type="number" step="0.1" min="0" max="20" value="${sim.aimMoa}" data-sim="aimMoa" data-t="num"><em>MOA</em></label>
    <label class="f"><span>Bow tune</span><select data-sim="tune">${opt(TUNE, sim.tune)}</select></label>
    <label class="f"><span>Head / insert alignment</span><select data-sim="align">${opt(ALIGN, sim.align)}</select></label>
    <label class="f"><span>Arrows</span><select data-sim="set"><option value="dozen" ${sim.set === 'dozen' ? 'selected' : ''}>A dozen (real tolerances)</option><option value="single" ${sim.set === 'single' ? 'selected' : ''}>One arrow, shot again and again</option></select></label>
    <label class="f"><span>Speed spread (1 SD)</span><input type="number" step="0.1" min="0" max="15" value="${sim.speedSd}" data-sim="speedSd" data-t="num"><em>fps</em></label>
    <label class="f"><span>Crosswind</span><input type="number" step="1" min="0" max="40" value="${sim.windMph}" data-sim="windMph" data-t="num"><em>mph</em></label>
    <label class="f"><span>Gusts (1 SD)</span><input type="number" step="0.5" min="0" max="20" value="${sim.gustMph}" data-sim="gustMph" data-t="num"><em>mph</em></label>
    <label class="f chk"><input type="checkbox" data-sim="holdWind" data-t="bool" ${sim.holdWind ? 'checked' : ''}><span>Hold off for the wind</span></label>
    <label class="f"><span>Range</span><select data-sim="range">${opt(RANGE, sim.range)}</select></label>
    <label class="f"><span>Sighted in with</span><select data-sim="sightIn"><option value="same" ${sim.sightIn === 'same' ? 'selected' : ''}>This exact arrow</option><option value="field" ${sim.sightIn === 'field' ? 'selected' : ''}>Field points</option></select></label>
    <label class="f"><span>Target</span><select data-sim="face">${faceOpts}</select></label>
    <label class="f chk"><input type="checkbox" data-sim="compareFP" data-t="bool" ${sim.compareFP ? 'checked' : ''}><span>Also shoot field points</span></label>
    <div class="f btns"><button id="sim-run" class="primary">Shoot</button><button id="sim-reroll">New random set</button></div>
  </div>`;
}
function renderSimShell() {
  $('#tab-sim').innerHTML = `<div class="card"><h3>Shot simulator</h3><p class="muted">Shoots your exact build many times through a full flight model: drag, gravity, the arrow turning into the wind, fletching and broadhead side forces, spin, and random errors from you, the bow, the arrows and the air. Dots that land far apart tell you what to fix.</p>${simControls()}</div>
  <div class="cols sim-cols"><div class="card"><h3>Target at <span id="sim-yd">${sim.yd}</span> yd</h3><canvas id="sim-target" width="460" height="460"></canvas><div class="legend-row"><span class="lg-cur">This build</span><span class="lg-fp">Field points</span><span class="lg-mpi">Group center</span></div></div>
  <div class="card"><h3>Group</h3><div id="sim-stats" class="stats"></div><h3>What opens the group</h3><div id="sim-attr" class="attr"></div></div></div>
  <div class="card"><h3>Flight paths, side view (height vs your line of sight)</h3><canvas id="sim-side" width="1100" height="250"></canvas>
  <h3>Flight paths, top view (left / right, stretched so you can see it)</h3><canvas id="sim-top" width="1100" height="200"></canvas></div>`;
  const ctl = $('#tab-sim .simctl');
  ctl.addEventListener('input', (e) => {
    const t = e.target; const k = t.dataset.sim; if (!k) return;
    let v = t.dataset.t === 'num' ? parseFloat(t.value) : t.dataset.t === 'bool' ? t.checked : t.value;
    sim[k] = v;
    if (k === 'skill') { sim.aimMoa = SKILL[v].moa; const a = $('[data-sim="aimMoa"]'); if (a) a.value = sim.aimMoa; }
    if (k === 'yd') { $('#ydv').textContent = v; }
    scheduleSim(k === 'yd' ? 250 : 120);
  });
  ctl.addEventListener('change', (e) => { const t = e.target; if (t.type === 'checkbox') { sim[t.dataset.sim] = t.checked; scheduleSim(); } });
  $('#sim-run').onclick = () => runSim(true);
  $('#sim-reroll').onclick = () => { sim.seed = Math.floor(Math.random() * 1e6); runSim(true); };
}
let simTimer = null;
function scheduleSim(ms = 400) { clearTimeout(simTimer); simTimer = setTimeout(() => runSim(false), ms); }

function runSim(animate) {
  if (!R) return;
  if (!$('#sim-target')) renderSimShell();
  const face = FACES[sim.face || R.P.face] || FACES.v8;
  const o = { ...sim };
  const prep = prepare(R, o);
  const isField = R.pt.cat === 'field';
  const shots = runShots(R, o, prep, 'current');
  const fp = sim.compareFP && !isField ? runShots(R, o, prep, 'field') : null;
  const gs = groupStats(shots, face);
  const gfp = fp ? groupStats(fp, face) : null;
  simStale = false;
  clearTimeout(gaugeTimer); gaugeTimer = setTimeout(runGaugeGroup, 250);
  $('#sim-yd').textContent = sim.yd;
  drawTarget(shots, fp, gs, face, animate);
  drawPaths(shots, prep);
  const dirTxt = (x, z) => `${Math.abs(x) < 0.05 ? '' : f1(Math.abs(x), 1) + (x > 0 ? ' in right' : ' in left')}${Math.abs(x) >= 0.05 && Math.abs(z) >= 0.05 ? ', ' : ''}${Math.abs(z) < 0.05 ? '' : f1(Math.abs(z), 1) + (z > 0 ? ' in high' : ' in low')}` || 'dead center';
  const avgFps = shots.reduce((a, s) => a + s.fps, 0) / shots.length;
  const avgT = shots.reduce((a, s) => a + s.t, 0) / shots.length;
  let html = `<div class="st"><b>${f1(gs.es, 1)} in</b><span>${shots.length}-shot group (widest two holes)</span></div>
    <div class="st"><b>${f1(gs.meanRadius, 2)} in</b><span>Average distance from group center</span></div>
    <div class="st"><b>${f1(gs.cep50 * 2, 1)} in</b><span>Circle that holds half the shots (around your aim)</span></div>
    <div class="st"><b>${f1(gs.r90 * 2, 1)} in</b><span>Circle that holds 90%</span></div>
    <div class="st"><b>${dirTxt(gs.mpiX, gs.mpiZ) || 'centered'}</b><span>Group center vs aim</span></div>
    <div class="st"><b>${f1(avgFps, 0)} fps, ${f1(avgT, 3)} s</b><span>Speed and time at the target</span></div>`;
  if (gs.inVital != null) html += `<div class="st ${gs.inVital >= 95 ? 'good' : gs.inVital >= 80 ? 'warn' : 'bad'}"><b>${f1(gs.inVital, 0)}%</b><span>Hit the ${face.vital * 2} in vital zone</span></div>`;
  if (gs.avgScore != null) html += `<div class="st"><b>${f1(gs.avgScore, 2)} / ${gs.maxScore}</b><span>Average score${face.x ? `, ${gs.xCount} X` : ''}</span></div>`;
  if (gfp) html += `<div class="st ${Math.hypot(gs.mpiX - gfp.mpiX, gs.mpiZ - gfp.mpiZ) < 1.5 ? 'good' : 'warn'}"><b>${f1(Math.hypot(gs.mpiX - gfp.mpiX, gs.mpiZ - gfp.mpiZ), 1)} in apart</b><span>Broadhead group center vs field points (${dirTxt(gs.mpiX - gfp.mpiX, gs.mpiZ - gfp.mpiZ)} of them). Field point group ${f1(gfp.es, 1)} in.</span></div>`;
  $('#sim-stats').innerHTML = html;
  $('#sim-attr').innerHTML = '<p class="muted">Working it out...</p>';
  setTimeout(() => {
    const att = attribution(R, o, prep, 'current').sort((a, b) => b.meanRadius - a.meanRadius);
    const mx = Math.max(...att.map((a) => a.meanRadius), 0.01);
    $('#sim-attr').innerHTML = att.map((a) => `<div class="bar"><span>${a.label}</span><b style="width:${(a.meanRadius / mx) * 100}%"></b><em>${f1(a.meanRadius, 2)} in</em></div>`).join('') + '<p class="muted">Each bar is that one error source alone (average miss from its own center). Fix the longest bar first.</p>';
  }, 30);
}
function drawTarget(shots, fp, gs, face, animate) {
  const cv = $('#sim-target'); const ctx = cv.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const W = cv.clientWidth || 460; cv.width = W * dpr; cv.height = W * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const all = shots.concat(fp || []);
  let ext = face.vital ? face.vital * 1.6 : face.rings[face.rings.length - 1].r * 1.05;
  for (const s of all) ext = Math.max(ext, Math.abs(s.y) * 1.1, Math.abs(s.z) * 1.1);
  ext = Math.min(ext, 60);
  const c = W / 2, sc = (W / 2 - 14) / ext;
  const draw = (n) => {
    ctx.clearRect(0, 0, W, W);
    ctx.fillStyle = '#121620'; ctx.fillRect(0, 0, W, W);
    if (face.rings) {
      const cols = ['#f4f4f4', '#f4f4f4', '#1d1d1d', '#1d1d1d', '#2f7fd8', '#2f7fd8', '#d83a2f', '#d83a2f', '#f1c40f', '#f1c40f'];
      const rings = [...face.rings].sort((a, b) => b.r - a.r);
      rings.forEach((rg, i) => { ctx.beginPath(); ctx.arc(c, c, rg.r * sc, 0, 7); ctx.fillStyle = face.rings.length === 10 ? cols[i] : ['#3b4252', '#56617a', '#7c8aa8', '#f1c40f'][i] || '#888'; ctx.fill(); ctx.strokeStyle = '#00000055'; ctx.stroke(); });
      if (face.x) { ctx.beginPath(); ctx.arc(c, c, face.x * sc, 0, 7); ctx.strokeStyle = '#333'; ctx.stroke(); }
    } else {
      ctx.beginPath(); ctx.arc(c, c, face.vital * sc, 0, 7); ctx.fillStyle = '#1f3a2c'; ctx.fill(); ctx.strokeStyle = '#3ddc84'; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
      ctx.fillStyle = '#3ddc84aa'; ctx.font = '12px system-ui'; ctx.fillText(`${face.vital * 2} in vitals`, c - face.vital * sc + 6, c - face.vital * sc + 16);
    }
    ctx.strokeStyle = '#ffffff22';
    const step = ext > 20 ? 5 : ext > 8 ? 2 : 1;
    for (let v = -Math.floor(ext); v <= ext; v += step) { ctx.beginPath(); ctx.moveTo(c + v * sc, 0); ctx.lineTo(c + v * sc, W); ctx.moveTo(0, c + v * sc); ctx.lineTo(W, c + v * sc); ctx.stroke(); }
    ctx.strokeStyle = '#ffffff66'; ctx.beginPath(); ctx.moveTo(c - 10, c); ctx.lineTo(c + 10, c); ctx.moveTo(c, c - 10); ctx.lineTo(c, c + 10); ctx.stroke();
    const dot = (s, col, r = 3.2) => { ctx.beginPath(); ctx.arc(c + s.y * sc, c - s.z * sc, r, 0, 7); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = '#000a'; ctx.stroke(); };
    if (fp) fp.slice(0, n).forEach((s) => dot(s, '#4fd1ffcc', 2.6));
    shots.slice(0, n).forEach((s) => dot(s, '#ff8a2acc'));
    if (n >= shots.length) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      const mx = c + gs.mpiX * sc, mz = c - gs.mpiZ * sc;
      ctx.beginPath(); ctx.moveTo(mx - 7, mz - 7); ctx.lineTo(mx + 7, mz + 7); ctx.moveTo(mx + 7, mz - 7); ctx.lineTo(mx - 7, mz + 7); ctx.stroke();
      ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(mx, mz, gs.meanRadius * sc, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
    }
    ctx.fillStyle = '#9aa6b8'; ctx.font = '11px system-ui'; ctx.fillText(`grid ${step} in`, 8, W - 8);
  };
  if (animate) { let n = 0; const tick = () => { n += Math.max(1, Math.ceil(shots.length / 40)); draw(n); if (n < shots.length) requestAnimationFrame(tick); }; tick(); }
  else draw(shots.length);
}
function drawPaths(shots, prep) {
  const side = $('#sim-side'), top = $('#sim-top');
  const X = prep.X;
  for (const [cv, comp, label] of [[side, 2, 'in above / below aim line'], [top, 1, 'in left / right']]) {
    const ctx = cv.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const W = cv.clientWidth || 1100, H = cv.clientHeight || 220;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#121620'; ctx.fillRect(0, 0, W, H);
    let lo = 1e9, hi = -1e9;
    const val = (p) => (comp === 2 ? (p[2] - prep.hs) : p[1]) / 0.0254;
    for (const s of shots) if (s.path) for (const p of s.path) { const v = val(p); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    if (comp === 1) { const m = Math.max(Math.abs(lo), Math.abs(hi), 2); lo = -m; hi = m; }
    const padL = 46, padB = 22;
    const sx = (x) => padL + (x / X) * (W - padL - 10);
    const sy = (v) => 8 + ((hi - v) / (hi - lo || 1)) * (H - padB - 12);
    ctx.strokeStyle = '#ffffff1a'; ctx.fillStyle = '#9aa6b8'; ctx.font = '11px system-ui';
    const yd = X / 0.9144;
    for (let i = 0; i <= yd; i += yd > 50 ? 10 : 5) { ctx.beginPath(); ctx.moveTo(sx(i * 0.9144), 6); ctx.lineTo(sx(i * 0.9144), H - padB); ctx.stroke(); const lbl = i + ' yd'; ctx.fillText(lbl, Math.min(W - 6 - ctx.measureText(lbl).width, sx(i * 0.9144) - 10), H - 6); }
    const stepV = (hi - lo) > 30 ? 10 : (hi - lo) > 10 ? 2 : (hi - lo) > 4 ? 1 : 0.5;
    for (let v = Math.ceil(lo / stepV) * stepV; v <= hi; v += stepV) { ctx.beginPath(); ctx.moveTo(padL, sy(v)); ctx.lineTo(W - 10, sy(v)); ctx.stroke(); ctx.fillText(String(+v.toFixed(1)), 6, sy(v) + 4); }
    ctx.strokeStyle = '#3ddc84'; ctx.beginPath(); ctx.moveTo(padL, sy(0)); ctx.lineTo(W - 10, sy(0)); ctx.stroke();
    ctx.globalAlpha = Math.max(0.08, Math.min(0.5, 12 / shots.length));
    ctx.strokeStyle = '#ff8a2a'; ctx.lineWidth = 1.2;
    for (const s of shots) {
      if (!s.path) continue;
      ctx.beginPath();
      s.path.forEach((p, i) => { const x = sx(p[0]), y = sy(val(p)); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.fillStyle = '#9aa6b8'; ctx.fillText(label, padL + 4, 18);
  }
}

// ---------------------------------------------------------------------------
// Build it for me
// ---------------------------------------------------------------------------
function renderBuilder() {
  const brands = [...new Set(SHAFTS.filter((s) => !s.custom).map((s) => s.brand))];
  $('#tab-build').innerHTML = `<div class="card"><h3>Build it for me</h3>
    <p class="muted">Searches every shaft, spine, insert and point weight in the database for your bow and use, throws out anything the spine model says will not tune, and ranks the rest against the targets for ${esc(R.P.label.toLowerCase())}.</p>
    <div class="simctl">
      <label class="f"><span>Point type</span><select id="o-pt"><option value="keep">Keep mine (${esc(R.pt.label)})</option>${POINT_TYPES.map((p) => `<option value="${p.id}" ${R.pt.cat === 'field' && (R.P.group === 'hunt' || R.P.group === 'trad' || R.P.group === 'xbow') && p.id === R.P.defPoint ? 'selected' : ''}>${p.label}</option>`).join('')}</select></label>
      <label class="f"><span>Shaft diameter</span><select id="o-dia"><option value="any">Any</option><option value="micro">Micro (4mm class)</option><option value="small">Small (5mm class)</option><option value="std">Standard</option></select></label>
      <label class="f chk"><input type="checkbox" id="o-heavy" checked><span>Allow heavy inserts and half-outs</span></label>
      <label class="f"><span>Max total weight</span><input type="number" id="o-max" placeholder="none" min="200" max="1500"><em>gr</em></label>
      <label class="f"><span>Min FOC</span><input type="number" id="o-foc" placeholder="none" min="0" max="35"><em>%</em></label>
      <div class="f wide brands">${brands.map((b) => `<label class="chk"><input type="checkbox" class="o-brand" value="${b}" checked><span>${b}</span></label>`).join('')}</div>
      <div class="f btns"><button id="o-run" class="primary">Find my arrow</button></div>
    </div></div><div id="o-results"></div>`;
  $('#o-run').onclick = () => {
    const o = {
      pointType: $('#o-pt').value, dia: $('#o-dia').value, heavy: $('#o-heavy').checked,
      maxTotal: +$('#o-max').value || null, minFoc: +$('#o-foc').value || null,
      brands: $$('.o-brand').filter((c) => c.checked).map((c) => c.value),
    };
    $('#o-results').innerHTML = '<div class="card"><p>Searching...</p></div>';
    setTimeout(() => {
      const t0 = performance.now();
      const { results, searched } = optimize(state, o);
      const ms = performance.now() - t0;
      if (!results.length) { $('#o-results').innerHTML = '<div class="card"><p>No build in the database passed. Try allowing heavy inserts, another point type, or check draw weight and arrow length.</p></div>'; return; }
      $('#o-results').innerHTML = `<p class="muted pad">${searched} spine-legal combinations checked in ${f1(ms, 0)} ms. Best first.</p>` + results.map((c, i) => {
        const r = c.R;
        return `<div class="card result"><div class="rank">${i + 1}</div><div class="rbody"><h4>${esc(r.sh.name)} <span>${esc(r.sh.sizeLabel)}</span></h4>
          <p>${esc(getFront(c.st.front.insertId).label)} (${c.st.front.insertGr} gr), ${c.st.front.pointGr} gr ${esc(r.pt.label.toLowerCase())}, ${esc(getNock(c.st.rear.nockId).label)}</p>
          <div class="pills"><span>${f1(r.total, 0)} gr / ${f1(r.grams, 1)} g</span><span>${f1(r.gpp, 2)} gr/lb</span><span>FOC ${f1(r.foc, 1)}%</span><span>Spine ${r.spine.verdict.label.split(' (')[0].toLowerCase()} (${f1(r.spine.ratio, 2)})</span><span>${f1(r.v0, 0)} fps</span><span>${f1(r.ke, 0)} ft-lb</span><span>${f1(r.mom, 2)} mom</span>${r.pt.cat !== 'field' ? `<span>steering ${r.stab.risk.toLowerCase()}</span>` : ''}</div></div>
          <button class="primary" data-load="${i}">Load this build</button></div>`;
      }).join('');
      $$('[data-load]').forEach((b) => (b.onclick = () => { state = clone(results[+b.dataset.load].st); renderInputs(); recompute(); setTab('viewer'); toast('Build loaded'); }));
    }, 20);
  };
}

// ---------------------------------------------------------------------------
// Compare saved builds
// ---------------------------------------------------------------------------
function getBuilds() { try { return JSON.parse(localStorage.getItem(BUILDS) || '[]'); } catch (e) { return []; } }
function setBuilds(b) { try { localStorage.setItem(BUILDS, JSON.stringify(b)); } catch (e) { toast('Could not save (storage is off)'); } }
function renderCompare() {
  const builds = getBuilds();
  if (!builds.length) { $('#tab-compare').innerHTML = '<div class="card"><h3>Compare</h3><p>No saved builds yet. Use "Save build" at the top to keep a build here, then save a few to compare them side by side.</p></div>'; return; }
  const Rs = builds.map((b) => compute(deepMerge(DEFAULT_STATE, b.state)));
  const row = (label, fn) => `<tr><th>${label}</th>${Rs.map((r) => `<td>${fn(r)}</td>`).join('')}</tr>`;
  $('#tab-compare').innerHTML = `<div class="card"><h3>Compare saved builds</h3><div class="scroll"><table class="tbl cmp"><thead><tr><th></th>${builds.map((b, i) => `<th>${esc(b.name)}<div class="cmp-btns"><button data-cl="${i}">Load</button><button data-cd="${i}" class="ghost">Delete</button></div></th>`).join('')}</tr></thead><tbody>
    ${row('Shaft', (r) => esc(r.sh.name + ' ' + r.sh.sizeLabel))}
    ${row('Length', (r) => f1(r.L, 2) + ' in')}
    ${row('Point', (r) => `${r.st.front.pointGr} gr ${esc(r.pt.label.toLowerCase())}`)}
    ${row('Total', (r) => `${f1(r.total, 1)} gr / ${f1(r.grams, 2)} g`)}
    ${row('gr/lb', (r) => f1(r.gpp, 2))}
    ${row('FOC', (r) => f1(r.foc, 1) + '%')}
    ${row('Spine', (r) => `${r.spine.verdict.label} (${f1(r.spine.ratio, 2)})`)}
    ${row('Speed', (r) => f1(r.v0, 0) + ' fps')}
    ${row('KE / momentum', (r) => `${f1(r.ke, 1)} / ${f1(r.mom, 3)}`)}
    ${row('Speed at 40 yd', (r) => (r.table[3] ? f1(r.table[3].fps, 0) + ' fps' : 'n/a'))}
    ${row('Drop at 40 (20 yd pin)', (r) => (r.table[3] ? f1(r.table[3].drop, 1) + ' in' : 'n/a'))}
    ${row('Wind drift 40 yd', (r) => (r.table[3] ? f1(r.table[3].drift, 1) + ' in' : 'n/a'))}
    ${row('Broadhead steering', (r) => `${r.stab.risk} (${f1(r.stab.ratio, 2)})`)}
    </tbody></table></div></div>`;
  $$('[data-cl]').forEach((b) => (b.onclick = () => { state = deepMerge(DEFAULT_STATE, builds[+b.dataset.cl].state); renderInputs(); recompute(); setTab('viewer'); toast('Build loaded'); }));
  $$('[data-cd]').forEach((b) => (b.onclick = () => { builds.splice(+b.dataset.cd, 1); setBuilds(builds); renderCompare(); }));
}

// ---------------------------------------------------------------------------
// Parts library and learn
// ---------------------------------------------------------------------------
function renderLibrary() {
  const shaftRows = SHAFTS.filter((s) => !s.custom).flatMap((s) => s.sizes.map((z) => `<tr><td>${s.brand}</td><td>${esc(s.model)}</td><td>${z.label || z.spine}</td><td>${z.gpi}</td><td>${z.od.toFixed(3)}${z.odEst ? '*' : ''}</td><td>${s.idIn || ''}</td><td>${esc(s.straight)}</td><td>${s.use.join(', ')}</td></tr>`)).join('');
  const comp = (list, cols) => list.filter((p) => p.id !== 'none').map((p) => `<tr>${cols.map((c) => `<td>${esc(typeof c === 'function' ? c(p) : p[c] ?? '')}</td>`).join('')}</tr>`).join('');
  const src = (p) => (p.src === 'mfr' ? 'maker spec' : p.src === 'typ' ? 'typical' : 'estimate');
  $('#tab-library').innerHTML = `<div class="card"><h3>Shafts</h3><input id="lib-filter" class="filter" placeholder="Filter, for example: 340, Easton, 4mm"><div class="scroll tall"><table class="tbl" id="lib-shafts"><thead><tr><th>Brand</th><th>Model</th><th>Spine</th><th>GPI</th><th>OD in</th><th>ID in</th><th>Straightness</th><th>Use</th></tr></thead><tbody>${shaftRows}</tbody></table></div><p class="muted">* outside diameter estimated from GPI and inside diameter.</p></div>
  <div class="cols"><div class="card"><h3>Inserts, outserts, half-outs, collars, footers</h3><div class="scroll tall"><table class="tbl"><thead><tr><th>Part</th><th>Type</th><th>Grains</th><th>Length in</th><th>Fits</th><th>Source</th></tr></thead><tbody>${comp(FRONT, ['label', 'kind', 'gr', 'len', (p) => p.sys.join(', '), src])}</tbody></table></div></div>
  <div class="card"><h3>Nocks</h3><div class="scroll tall"><table class="tbl"><thead><tr><th>Nock</th><th>Grains</th><th>Collar / bushing</th><th>Fits</th><th>Source</th></tr></thead><tbody>${comp(NOCKS, ['label', 'gr', (p) => (p.collarGr || p.bushingGr || ''), (p) => p.sys.join(', '), src])}</tbody></table></div></div></div>
  <div class="cols"><div class="card"><h3>Vanes and feathers</h3><div class="scroll tall"><table class="tbl"><thead><tr><th>Fletching</th><th>Length in</th><th>Height in</th><th>Grains each</th><th>Source</th></tr></thead><tbody>${comp(VANES, ['label', 'len', 'h', 'gr', src])}</tbody></table></div></div>
  <div class="card"><h3>Glue and wraps</h3><table class="tbl"><thead><tr><th>Item</th><th>Weight</th></tr></thead><tbody>${INSERT_GLUES.filter((g) => g.gr).map((g) => `<tr><td>Insert glue: ${g.label}</td><td>about ${g.gr} gr per 0.75 in insert</td></tr>`).join('')}${FLETCH_GLUES.filter((g) => g.grPerIn).map((g) => `<tr><td>${g.label}</td><td>about ${g.grPerIn} gr per inch of vane base</td></tr>`).join('')}${WRAPS.filter((w) => w.gr).map((w) => `<tr><td>${w.label}</td><td>${w.gr} gr</td></tr>`).join('')}</tbody></table>
  <h3>Points and broadheads</h3><table class="tbl"><thead><tr><th>Type</th><th>Default cut</th><th>Blades</th></tr></thead><tbody>${POINT_TYPES.map((p) => `<tr><td>${p.label}</td><td>${p.cut ? p.cut + ' in' : ''}</td><td>${p.blades || ''}</td></tr>`).join('')}</tbody></table></div></div>`;
  $('#lib-filter').oninput = (e) => { const q = e.target.value.toLowerCase(); $$('#lib-shafts tbody tr').forEach((tr) => (tr.style.display = tr.textContent.toLowerCase().includes(q) ? '' : 'none')); };
}

// ---------------------------------------------------------------------------
// Print sheet
// ---------------------------------------------------------------------------
function renderPrint() {
  const r = R, st = state;
  const rows = [...r.parts].sort((a, b) => b.x - a.x).map((p) => `<tr><td>${esc(p.label)}</td><td>${f1(p.gr, 1)} gr</td><td>${f1(p.gr * GR_G, 2)} g</td></tr>`).join('');
  $('#print-sheet').innerHTML = `<h1>Arrow build sheet</h1><p>${esc(getBowType(st.bow.type).label)}, ${st.bow.drawWeight} lb, ${st.bow.drawLength} in draw${st.bow.type === 'compound' ? `, ${st.bow.ibo} IBO` : ''}. Use: ${esc(r.P.label)}.</p>
    <h2>${esc(r.sh.name)} ${esc(r.sh.sizeLabel)}</h2>
    <p>Arrow length ${f1(r.L, 3)} in (nock groove to end of shaft). Cut carbon to ${f1(r.B.Lc, 3)} in.</p>
    <table>${rows}<tr><th>Total</th><th>${f1(r.total, 1)} gr</th><th>${f1(r.grams, 2)} g</th></tr></table>
    <p>FOC ${f1(r.foc, 1)}% (balance ${f1(r.bp, 2)} in from nock). ${f1(r.gpp, 2)} gr/lb. Spine: ${r.spine.verdict.label}${r.spine.ratio ? ` (ratio ${f1(r.spine.ratio, 2)})` : ''}.</p>
    <p>Speed ${f1(r.v0, 0)} fps, ${f1(r.ke, 1)} ft-lb, momentum ${f1(r.mom, 3)}. Fletching ${st.fletch.count} x ${esc(getVane(st.fletch.vaneId).label)}, ${st.fletch.offset} deg offset, ${st.fletch.helical} deg helical, ${st.fletch.dist} in from nock groove.</p>
    <p>Made with Arrow Lab. Weigh finished arrows to confirm.</p>`;
}

// ---------------------------------------------------------------------------
// Sweet spots beside the 3D view
// ---------------------------------------------------------------------------
let gaugeTimer = null;
function renderSweetSpots() {
  if (!R) return;
  let G;
  try { G = buildGauges(R, state); } catch (e) { console.error(e); return; }
  renderGauges($('#gauge-strip'), $('#gauge-grid'), G, groupGauge(R, state, null, null, null, { ...sim, shots: 100 }));
  clearTimeout(gaugeTimer);
  gaugeTimer = setTimeout(runGaugeGroup, 650);
}
function runGaugeGroup() {
  if (!R) return;
  try {
    const o = { ...sim, shots: 100 };
    const face = FACES[sim.face || R.P.face] || FACES.v8;
    const prep = prepare(R, o);
    const shots = runShots(R, o, prep, 'current', 100, null, 0, false);
    const gs = groupStats(shots, face);
    const g = groupGauge(R, state, shots, gs, face, { ...o, skillLabel: (SKILL[o.skill] || {}).label, tuneLabel: (TUNE[o.tune] || {}).label });
    renderGroupOnly($('#gauge-strip'), $('#gauge-grid'), g);
  } catch (e) { console.error(e); }
}

// ---------------------------------------------------------------------------
// Tabs and boot
// ---------------------------------------------------------------------------
function setTab(t) {
  activeTab = t;
  $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  $$('.panel').forEach((p) => p.classList.toggle('on', p.id === 'tab-' + t));
  if (t === 'viewer' && viewer) viewer.resize();
  if (t === 'sim') { if (!$('#sim-target')) renderSimShell(); if (simStale) runSim(true); }
  if (t === 'build') renderBuilder();
  if (t === 'compare') renderCompare();
  if (t === 'library' && !$('#lib-filter')) renderLibrary();
}

async function boot() {
  renderInputs();
  bindInputs();
  $$('#tabs button').forEach((b) => (b.onclick = () => setTab(b.dataset.tab)));
  $('#gauge-strip').addEventListener('click', (e) => {
    const row = e.target.closest('.gs-row');
    if (!row) return;
    const card = $('#g-' + row.dataset.g);
    if (!card) return;
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash');
  });
  $('#btn-save').onclick = () => {
    const name = prompt('Name this build', `${getShaft(state.arrow.shaftId).model.split(' (')[0]} ${state.arrow.spine}, ${state.front.pointGr} gr`);
    if (!name) return;
    const b = getBuilds(); b.push({ name, at: Date.now(), state: clone(state) }); setBuilds(b); toast('Saved. See the Compare tab.');
  };
  $('#btn-share').onclick = async () => { const link = shareLink(); try { await navigator.clipboard.writeText(link); toast('Share link copied'); } catch (e) { prompt('Copy this link', link); } };
  $('#btn-print').onclick = () => window.print();
  $('#btn-reset').onclick = () => { if (confirm('Reset every input to the starting build?')) { state = clone(DEFAULT_STATE); history.replaceState(null, '', location.pathname); renderInputs(); recompute(); } };
  try {
    const { ArrowViewer } = await import('./viewer3d.js');
    viewer = new ArrowViewer($('#viewer'), $('#viewer-tools'), $('#viewer-tip'));
  } catch (e) {
    console.error(e);
    $('#viewer').innerHTML = '<div class="no3d">The 3D view could not load in this browser. Everything else still works.</div>';
  }
  recompute();
  renderInputs();
  if (location.hash.startsWith('#b=')) history.replaceState(null, '', location.pathname);
  window.__arrowlab = { get state() { return state; }, get R() { return R; }, setTab, runSim };
}
boot();
