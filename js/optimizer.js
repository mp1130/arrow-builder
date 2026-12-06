// "Build it for me": search every shaft, size, insert and point weight in the database,
// keep the spine-legal ones, and rank them against the purpose targets.
import { SHAFTS, FRONT, RULES } from './data.js';
import { compute, getPurpose, getFront, getNock, getBowType, targetsFor, applyPointType, getPointType } from './physics.js';

const clone = (o) => JSON.parse(JSON.stringify(o));

export function shaftFitsUse(sh, P, bt) {
  if (sh.custom) return false;
  if (bt.xbow) return sh.use.includes('xbow');
  if (sh.use.includes('xbow')) return false;
  const g = P.group;
  if (g === 'hunt') return sh.use.includes('hunt');
  if (g === 'trad') return sh.use.includes('trad') || sh.use.includes('hunt');
  if (g === '3d') return sh.use.includes('3d') || sh.use.includes('target') || sh.use.includes('hunt');
  if (g === 'target') return sh.use.includes('target') || sh.use.includes('3d');
  return true;
}

export function applyShaft(st, sh, size) {
  st.arrow.shaftId = sh.id;
  st.arrow.spine = size.spine;
  const ins = getFront(sh.defInsert);
  st.front.insertId = ins.id;
  st.front.insertGr = size.outsertGr && ins.id === 'be_xout' ? size.outsertGr : ins.gr;
  st.front.insertLen = ins.len;
  const nk = getNock(sh.defNock);
  st.rear.nockId = nk.id;
  st.rear.nockGr = nk.gr;
  st.rear.nockCollarGr = nk.collarGr || 0;
  st.rear.bushingGr = nk.bushingGr || 0;
  return st;
}

function frontOptions(sh, heavy) {
  const opts = [getFront(sh.defInsert)];
  if (!heavy) return opts;
  for (const f of FRONT) {
    if (f.id === sh.defInsert || f.kind === 'none' || f.kind === 'collar' || f.kind === 'footer' || f.kind === 'weight') continue;
    if (!f.sys.includes(sh.system)) continue;
    if (f.gr < 40) continue;
    opts.push(f);
  }
  return opts.slice(0, 5);
}

export function scoreBuild(R, P, o = {}) {
  let s = 0;
  const why = [];
  const r = R.spine.ratio;
  if (r != null) {
    const sp = Math.log(r) / 0.08;
    s += sp * sp * 3;
    if (P.group === 'hunt' && r > 1.0) s += (r - 1) * 60;
  }
  const tg = targetsFor(P, R.bt);
  const [f0, f1] = tg.foc;
  const fm = (f0 + f1) / 2, fw = Math.max(1, (f1 - f0) / 2);
  s += ((R.foc - fm) / fw) ** 2 * 1.5;
  if (R.foc < f0) s += ((f0 - R.foc) / 2) ** 2 * 4;
  if (R.foc > f1) s += ((R.foc - f1) / 3) ** 2 * 2;
  if (R.st.front.insertId !== R.sh.shaft.defInsert) s += 0.3;
  if (tg.gpp && tg.gpp[2] > 0) {
    const [lo, id, hi] = tg.gpp;
    s += ((R.gpp - id) / 0.8) ** 2 * 2;
    if (R.gpp < lo) s += ((lo - R.gpp) / 0.3) ** 2 * 10;
    if (R.gpp > hi) s += ((R.gpp - hi) / 0.5) ** 2 * 4;
  }
  if (P.ke && R.ke < P.ke) s += ((P.ke - R.ke) / 5) ** 2 * 6;
  if (P.mom && R.mom < P.mom) s += ((P.mom - R.mom) / 0.04) ** 2 * 6;
  if (P.weightMin && R.total < P.weightMin) s += ((P.weightMin - R.total) / 25) ** 2 * 8;
  const rules = (P.rules || []).map((k) => RULES[k]).filter(Boolean);
  for (const rule of rules) {
    if (rule.maxSpeed) {
      const gap = rule.maxSpeed - R.v0;
      if (gap < 2) return { score: Infinity, why: ['over the speed limit'] };
      s += (gap / 10) ** 2 * 2;
    }
    if (rule.minGpp && R.gpp < rule.minGpp) return { score: Infinity, why: ['under the minimum gr/lb'] };
  }
  if ((P.group === 'target') && !rules.some((x) => x.maxSpeed)) s += Math.max(0, 320 - R.v0) / 12;
  if (R.stab) {
    if (R.stab.ratio > 0.35) s += ((R.stab.ratio - 0.35) / 0.1) ** 2 * 2;
    if (R.stab.margin < 0) s += 500;
  }
  if (o.maxTotal && R.total > o.maxTotal) s += ((R.total - o.maxTotal) / 10) ** 2 * 5;
  if (o.minFoc && R.foc < o.minFoc) s += ((o.minFoc - R.foc) / 1) ** 2 * 5;
  if (!R.bt.trad && !R.bt.xbow && R.gpp < 5) return { score: Infinity, why: ['under 5 gr/lb'] };
  return { score: s, why };
}

export function optimize(base, o = {}) {
  const P = getPurpose(base.purpose);
  const bt = getBowType(base.bow.type);
  const rules = (P.rules || []).map((k) => RULES[k]).filter(Boolean);
  const maxDia = Math.min(9, ...rules.map((r) => r.maxDia || 9));
  const brands = o.brands && o.brands.length ? o.brands : null;
  const pointType = o.pointType && o.pointType !== 'keep' ? o.pointType : base.front.pointType;
  let pws = (P.pts || [100, 125]).slice();
  if (o.pointWeights && o.pointWeights.length) pws = o.pointWeights;
  const diaMax = o.dia === 'micro' ? 0.25 : o.dia === 'small' ? 0.275 : o.dia === 'std' ? 9 : 9;
  const diaMin = o.dia === 'std' ? 0.28 : 0;
  const cands = [];
  for (const sh of SHAFTS) {
    if (!shaftFitsUse(sh, P, bt)) continue;
    if (brands && !brands.includes(sh.brand)) continue;
    for (const size of sh.sizes) {
      if (size.od > maxDia || size.od > diaMax || size.od < diaMin) continue;
      for (const ins of frontOptions(sh, o.heavy !== false)) {
        for (const pw of pws) {
          const st = applyShaft(clone(base), sh, size);
          if (ins.id !== sh.defInsert) {
            st.front.insertId = ins.id; st.front.insertGr = ins.gr; st.front.insertLen = ins.len;
          }
          st.front.pointGr = pw;
          if (st.front.pointType !== pointType) applyPointType(st, pointType, true);
          else { const pt = getPointType(pointType); if (pt.cutBy) st.front.cut = pt.cutBy[pw] || pt.cut; }
          const R = compute(st, { quick: true });
          const r = R.spine.ratio;
          if (r != null && (r < 0.82 || r > 1.15)) continue;
          const sc = scoreBuild(R, P, o);
          if (!isFinite(sc.score)) continue;
          cands.push({ st, R, score: sc.score });
        }
      }
    }
  }
  cands.sort((a, b) => a.score - b.score);
  // keep the best 3 variants per shaft model, re-score the top ones with aerodynamics
  const perModel = {};
  const short = [];
  for (const c of cands) {
    const k = c.st.arrow.shaftId;
    perModel[k] = (perModel[k] || 0) + 1;
    if (perModel[k] > 3) continue;
    short.push(c);
    if (short.length >= 36) break;
  }
  const full = short.map((c) => {
    const R = compute(c.st, { lite: true });
    const sc = scoreBuild(R, P, o);
    return { st: c.st, R, score: sc.score };
  }).filter((c) => isFinite(c.score));
  full.sort((a, b) => a.score - b.score);
  const seen = new Set();
  const out = [];
  for (const c of full) {
    const k = c.st.arrow.shaftId + '|' + c.st.arrow.spine;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(c);
    if (out.length >= (o.top || 10)) break;
  }
  return { results: out, searched: cands.length };
}
