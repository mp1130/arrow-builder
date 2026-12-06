// Arrow Lab physics: weights, balance, spine, speed, energy, drag, trajectory, spin, stability, bending modes.
import { SHAFTS, FRONT, NOCKS, VANES, WRAPS, INSERT_GLUES, FLETCH_GLUES, POINT_TYPES, BOW_TYPES, RULES, KE_CLASSES, PURPOSES, FACES } from './data.js';

export const GR_G = 0.06479891;
export const GR_KG = 6.479891e-5;
export const IN_M = 0.0254;
export const FPS_MS = 0.3048;
export const YD_M = 0.9144;
export const IN2_M2 = 6.4516e-4;
const G = 9.80665;
const KE_DIV = 450436; // gr * fps^2 -> ft-lb
const MOM_DIV = 225218; // gr * fps -> slug ft/s

export const byId = (arr, id) => arr.find((x) => x.id === id);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const getShaft = (id) => byId(SHAFTS, id) || SHAFTS[0];
export const getPurpose = (id) => byId(PURPOSES, id) || PURPOSES[0];
export const getBowType = (id) => byId(BOW_TYPES, id) || BOW_TYPES[0];
export const getPointType = (id) => byId(POINT_TYPES, id) || POINT_TYPES[0];
export const getFront = (id) => byId(FRONT, id) || FRONT[0];
export const getNock = (id) => byId(NOCKS, id) || NOCKS[0];
export const getVane = (id) => byId(VANES, id) || VANES[0];
// Cutting diameter for a head at a given weight (some heads cut wider in heavier versions)
export function cutFor(pt, gr) {
  if (pt.cutBy && pt.cutBy[Math.round(+gr)]) return pt.cutBy[Math.round(+gr)];
  return pt.cut;
}
// Switch the point or broadhead, carrying over its real dimensions and the closest weight it comes in
export function applyPointType(st, id, keepWeight = false) {
  const p = getPointType(id);
  const f = st.front;
  f.pointType = p.id;
  if (!keepWeight && p.weights && p.weights.length) {
    const cur = +f.pointGr || 100;
    const near = p.weights.reduce((b, w) => (Math.abs(w - cur) < Math.abs(b - cur) ? w : b), p.weights[0]);
    f.pointGr = p.defGr && Math.abs(near - cur) > 30 ? p.defGr : near;
  }
  if (p.cut) f.cut = cutFor(p, f.pointGr);
  f.headLen = p.len;
  f.bladeLen = p.bladeLen || 0;
  if (p.bevel) f.bevel = p.bevel;
  return p;
}
// Purpose targets can differ for traditional bows (heavier arrows, more FOC)
export function targetsFor(P, bt) {
  return { gpp: bt.trad && P.gppTrad ? P.gppTrad : P.gpp, foc: bt.trad && P.focTrad ? P.focTrad : P.foc };
}

// Normalized vane outlines (s from rear edge 0 to front edge 1, height 0..1). Shared with the 3D view.
export const VANE_PROFILES = {
  shield: [[0, 0], [0, 0.62], [0.07, 0.92], [0.2, 1.0], [0.42, 0.93], [0.66, 0.62], [0.88, 0.25], [1, 0]],
  low: [[0, 0], [0, 0.7], [0.12, 0.95], [0.3, 1.0], [0.58, 0.78], [0.84, 0.36], [1, 0]],
  parabolic: [[0, 0], [0.02, 0.75], [0.15, 0.98], [0.35, 1.0], [0.6, 0.8], [0.85, 0.4], [1, 0]],
  spin: [[0, 0], [0.05, 0.85], [0.3, 1.0], [0.65, 0.86], [0.9, 0.42], [1, 0]],
  feather: [[0, 0], [0, 0.55], [0.06, 0.9], [0.18, 1.0], [0.3, 0.86], [0.34, 0.97], [0.5, 0.9], [0.75, 0.55], [0.92, 0.2], [1, 0]],
};
export function profileArea(name) {
  const p = VANE_PROFILES[name] || VANE_PROFILES.shield;
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[(i + 1) % p.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a) / 2;
}

// ---------------------------------------------------------------------------
export function air(altFt = 0, tempF = 59) {
  const h = altFt * 0.3048;
  const T = ((tempF - 32) * 5) / 9 + 273.15;
  const P = 101325 * Math.pow(1 - 2.25577e-5 * h, 5.25588);
  const rho = P / (287.05 * T);
  const mu = (1.458e-6 * Math.pow(T, 1.5)) / (T + 110.4);
  return { rho, mu, nu: mu / rho, T, P };
}

export function resolveShaft(st) {
  const a = st.arrow;
  const shaft = getShaft(a.shaftId);
  if (shaft.wood) {
    const lbs = Math.max(20, +a.woodLbs || 55);
    return { shaft, gpi: +a.customGpi, od: +a.customOd, idIn: 0, defl: 31.5 / lbs, spineLabel: `${lbs}# wood`, name: 'Wood shaft', odEst: false, sizeLabel: `${lbs}#` };
  }
  if (shaft.custom) {
    return { shaft, gpi: +a.customGpi, od: +a.customOd, idIn: +a.customId, defl: (+a.customSpine || 340) / 1000, spineLabel: String(a.customSpine), name: 'Custom shaft', odEst: false, sizeLabel: String(a.customSpine) };
  }
  let size = shaft.sizes.find((z) => z.spine === +a.spine);
  if (!size) size = shaft.sizes.reduce((b, z) => (Math.abs(z.spine - a.spine) < Math.abs(b.spine - a.spine) ? z : b), shaft.sizes[0]);
  const xb = shaft.system === 'xbow';
  return {
    shaft, size, gpi: size.gpi, od: size.od, idIn: shaft.idIn, defl: xb ? null : size.spine / 1000,
    spineLabel: size.label ? `${size.label} (${size.spine})` : String(size.spine),
    sizeLabel: size.label || String(size.spine), name: `${shaft.brand} ${shaft.model}`, odEst: !!size.odEst,
  };
}

// ---------------------------------------------------------------------------
// Parts list with weights and positions (inches from the nock groove, toward the point)
// ---------------------------------------------------------------------------
export function buildParts(st) {
  const sh = resolveShaft(st);
  const a = st.arrow, f = st.front, r = st.rear, fl = st.fletch;
  const L = Math.max(10, +a.length);
  const nock = getNock(r.nockId);
  const kind = nock.kind;
  const x0 = kind === 'pin' ? 0.4 : kind === 'xbow' ? 0.1 : 0.15;
  const Lc = Math.max(5, L - x0);
  const parts = [];
  const add = (key, label, gr, x, group, extra = {}) => {
    gr = +gr;
    if (gr > 0) parts.push({ key, label, gr, x, group, ...extra });
  };
  add('shaft', `Shaft: ${sh.name} ${sh.sizeLabel} (${sh.gpi} gpi x ${Lc.toFixed(2)} in of carbon)`, sh.gpi * Lc, x0 + Lc / 2, 'shaft', { len: Lc });
  const nockX = kind === 'lighted' ? x0 + 0.45 : kind === 'pin' ? 0.22 : x0 + 0.05;
  add('nock', nock.label, r.nockGr, nockX, 'rear');
  add('bushing', 'Nock bushing / pin', r.bushingGr, x0 + 0.12, 'rear');
  add('nockcollar', 'Nock collar', r.nockCollarGr, x0 + 0.12, 'rear');
  const wrap = byId(WRAPS, r.wrapId) || WRAPS[0];
  add('wrap', wrap.id === 'none' ? 'Wrap' : wrap.label, r.wrapGr, x0 + (+r.wrapLen || 4) / 2, 'rear', { len: +r.wrapLen || 4 });
  const n = +fl.count || 3;
  const vane = getVane(fl.vaneId);
  const xv = +fl.dist + 0.45 * +fl.len;
  add('vanes', `Fletching: ${n} x ${vane.id === 'custom_vane' ? 'custom vane' : vane.label} at ${(+fl.gr).toFixed(1)} gr`, n * fl.gr, xv, 'rear', { len: +fl.len });
  const fg = byId(FLETCH_GLUES, fl.glue) || FLETCH_GLUES[0];
  add('fletchglue', `Fletching glue: ${fg.label}`, n * fg.grPerIn * fl.len, xv, 'glue', { rearGlue: true });

  const ins = getFront(f.insertId);
  const li = +f.insertLen || ins.len || 0.6;
  let insX = L - li / 2 + 0.05;
  if (ins.kind === 'halfout') insX = L + 0.1;
  else if (ins.kind === 'outsert') insX = L - 0.05;
  add('insert', ins.id === 'none' ? 'Insert' : ins.label, f.insertGr, insX, 'front', { kind: ins.kind, len: li, mat: ins.mat });
  const glue = byId(INSERT_GLUES, f.insertGlue) || INSERT_GLUES[0];
  if (+f.insertGr > 0) add('insertglue', `Insert glue: ${glue.label}`, glue.gr * (li / 0.75), insX, 'glue', { frontGlue: true });
  const col = getFront(f.collarId);
  add('collar', col.label, f.collarGr, L - 0.12, 'front');
  const foot = getFront(f.footerId);
  add('footer', foot.label, f.footerGr, L - (+f.footerLen || 2) / 2, 'front', { len: +f.footerLen || 2, footer: true });
  if (+f.footerGr > 0) add('footerglue', 'Footer glue', 0.5 * (+f.footerLen || 2), L - (+f.footerLen || 2) / 2, 'glue', { frontGlue: true });
  const wt = getFront(f.weightId);
  add('weight', wt.id === 'none' ? 'Added front weight' : wt.label, f.weightGr, L - 0.3, 'front');
  const pt0 = getPointType(f.pointType);
  const pt = { ...pt0 };
  if (pt.cat === 'fixed' || pt.cat === 'mech') {
    if (+f.headLen > 0.5) { pt.len = +f.headLen; pt.cg = (pt0.cg * pt.len) / pt0.len; }
    if (+f.bladeLen > 0.3) pt.bladeLen = Math.min(+f.bladeLen, pt.len - 0.3);
  }
  add('point', `${pt.cat === 'field' ? 'Point' : pt.cat === 'judo' || pt.cat === 'blunt' ? 'Small game head' : 'Broadhead'}: ${pt.label}, ${(+f.pointGr).toFixed(0)} gr`, f.pointGr, L + pt.cg, 'front', { len: pt.len, point: true });
  add('extra', 'Other weight', st.extra?.gr || 0, +st.extra?.pos || L / 2, 'other');
  return { parts, L, Lc, x0, sh, nock, pt, ins, vane, n, xv };
}

export function massProps(parts) {
  let total = 0, mx = 0;
  for (const p of parts) { total += p.gr; mx += p.gr * p.x; }
  const bp = mx / total;
  let I = 0;
  for (const p of parts) {
    const d = p.x - bp;
    I += p.gr * d * d;
    if (p.len) I += (p.gr * p.len * p.len) / 12;
  }
  let front = 0, rear = 0;
  for (const p of parts) {
    if (p.group === 'front') front += p.footer ? 0.6 * p.gr : p.gr;
    if (p.group === 'rear' || p.rearGlue) rear += p.gr;
    if (p.frontGlue) front += p.gr;
  }
  return { total, bp, I, front, rear };
}

// ---------------------------------------------------------------------------
// Spine. Required static deflection (inches) from a dynamic load model fitted to
// published Easton / Gold Tip charts. Returns null for crossbows.
// ---------------------------------------------------------------------------
export function spineRequired(st, frontGr, rearGr) {
  const bt = getBowType(st.bow.type);
  if (bt.xbow) return null;
  const L = +st.arrow.length;
  const dw = +st.bow.drawWeight;
  let E, C;
  const adj = {};
  if (!bt.trad) {
    adj.speed = clamp((+st.bow.ibo - 315) * 0.25, -8, 12);
    adj.front = 0.2 * (frontGr - 115);
    adj.rear = -0.05 * (rearGr - 27);
    adj.release = st.bow.release === 'fingers' ? 5 : 0;
    E = dw + adj.speed + adj.front + adj.rear + adj.release;
    C = 13762;
  } else {
    adj.front = 0.2 * (frontGr - 140);
    adj.rear = -0.05 * (rearGr - 27);
    adj.bow = bt.adj || 0;
    adj.release = st.bow.release === 'release' ? -3 : 0;
    E = dw + adj.front + adj.rear + adj.bow + adj.release;
    C = 17150;
  }
  E = Math.max(10, E);
  const EL = E * Math.pow(L / 28, 2);
  const defl = (C * Math.pow(EL, -0.9)) / 1000;
  return { E, EL, defl, adj, C };
}

export function spineVerdict(ratio) {
  if (ratio == null) return { key: 'na', label: 'Not used for crossbow bolts', cls: 'info' };
  if (ratio < 0.8) return { key: 'stiff2', label: 'Too stiff', cls: 'bad' };
  if (ratio < 0.9) return { key: 'stiff', label: 'Stiff side (fine for broadheads)', cls: 'warn' };
  if (ratio <= 1.1) return { key: 'ok', label: 'Matched', cls: 'good' };
  if (ratio <= 1.2) return { key: 'weak', label: 'Weak side', cls: 'warn' };
  return { key: 'weak2', label: 'Too weak', cls: 'bad' };
}

// ---------------------------------------------------------------------------
// Launch speed (fps)
// ---------------------------------------------------------------------------
export function launchSpeed(st, m) {
  const b = st.bow, bt = getBowType(b.type);
  const w = bt.xbow ? 0 : Math.max(0, +b.stringExtras || 0);
  if (b.chronoOn && +b.chronoFps > 0 && +b.chronoGr > 0) {
    return +b.chronoFps * Math.sqrt((+b.chronoGr + bt.k + w) / (m + bt.k + w));
  }
  if (bt.xbow) return +b.xbowSpeed * Math.sqrt((+b.xbowBolt + bt.k) / (m + bt.k));
  if (!bt.trad) {
    const ps = Math.max(8, +b.drawLength - +b.braceHeight - 1.75);
    const psI = Math.max(8, 30 - +b.braceHeight - 1.75);
    return +b.ibo * Math.sqrt((+b.drawWeight / 70) * Math.pow(ps / psI, 1.45) * ((350 + bt.k) / (m + bt.k + w)));
  }
  const ps = Math.max(6, +b.drawLength - +b.braceHeight - 1.75);
  const E = (+b.drawWeight * ps * bt.sf) / 12;
  return Math.sqrt((450240 * E) / (m + bt.k + w));
}

// ---------------------------------------------------------------------------
// Aerodynamics. Drag areas (CdA, m^2). Calibrated to published 50 yd chronograph
// drops for Easton Sonic 6.0 and Axis 4mm arrows (within about 5%).
// ---------------------------------------------------------------------------
export function arrowGeometry(st, B) {
  const { sh, pt, L, Lc, x0 } = B;
  const fl = st.fletch;
  const od = sh.od;
  const pointDia = pt.cat === 'field' ? od : pt.cat === 'fixed' || pt.cat === 'mech' ? Math.max(od, pt.ferDia || 0.3) : pt.cat === 'judo' ? 0.42 : Math.max(od, +st.front.cut || 0.5);
  const nBleed = pt.cat === 'fixed' && pt.bleeder ? 2 : 0;
  return {
    odIn: od, LcIn: Lc, L, x0,
    pointCat: pt.cat, pointId: pt.id, pointDiaIn: pointDia, pointLen: pt.len,
    cutIn: pt.cat === 'fixed' || pt.cat === 'mech' || pt.cat === 'blunt' ? +st.front.cut || pt.cut : pt.cut,
    blades: pt.blades || 0, bladeLenIn: pt.bladeLen || 0, nBleed, bleederIn: pt.bleeder || 0, b0: pt.b0 != null ? pt.b0 : 0.25, flightDia: pt.flightDia || 0.45,
    vane: { n: +fl.count, len: +fl.len, h: +fl.h, mat: fl.mat || 'vane', profile: fl.profile || 'shield', areaFactor: profileArea(fl.profile || 'shield'), angle: Math.abs(+fl.offset) + Math.abs(+fl.helical), dist: +fl.dist },
  };
}

export function dragAreas(geo, u, nu) {
  const d = geo.odIn * IN_M, Lc = geo.LcIn * IN_M;
  const Re = Math.max(2e4, (u * Lc) / nu);
  const Cf = 0.95 * 0.074 * Math.pow(Re, -0.2);
  const shaft = Cf * Math.PI * d * Lc;
  const dp = geo.pointDiaIn * IN_M;
  const Ap = (Math.PI / 4) * dp * dp;
  let point = 0;
  if (geo.pointCat === 'field') point = 0.3 * Ap;
  else if (geo.pointCat === 'fixed') {
    const rf = geo.pointDiaIn / 2;
    const blade = (cut, n) => {
      const hb = Math.max(0.05, cut / 2 - rf) * IN_M;
      const Sb = 0.5 * hb * geo.bladeLenIn * IN_M;
      return n * (0.005 * 2 * Sb + 0.04 * hb * hb);
    };
    point = 0.3 * Ap + blade(geo.cutIn, geo.blades - geo.nBleed) + (geo.nBleed ? blade(geo.bleederIn, geo.nBleed) : 0);
  } else if (geo.pointCat === 'mech') point = 0.35 * Ap + 0.3e-5 * Math.pow(geo.flightDia / 0.45, 2);
  else if (geo.pointCat === 'judo') point = 0.5 * (Math.PI / 4) * Math.pow(0.6 * IN_M, 2);
  else if (geo.pointCat === 'blunt') point = 0.8 * (Math.PI / 4) * Math.pow(geo.cutIn * IN_M, 2);
  const v = geo.vane;
  const hv = v.h * IN_M, lv = v.len * IN_M;
  const Sv = v.areaFactor * hv * lv;
  let perVane = 0.005 * 2 * Sv + 0.05 * hv * hv;
  if (v.mat === 'feather') perVane *= 1.8;
  else if (v.mat === 'spin') perVane *= 1.3;
  perVane *= 1 + 0.02 * v.angle;
  const vanes = v.n * perVane;
  const base = 0.12 * (Math.PI / 4) * d * d;
  return { shaft, point, vanes, base, total: shaft + point + vanes + base, Cf, Re };
}

// ---------------------------------------------------------------------------
// Static stability: normal force slopes (in^2 per radian) and center of pressure.
// ---------------------------------------------------------------------------
export function stability(geo, bp, drag) {
  const L = geo.L;
  const v = geo.vane;
  const items = [];
  const Sv = v.areaFactor * v.len * v.h;
  const ARv = (v.h * v.h) / Sv;
  let Nv1 = (Math.PI / 2) * ARv * Sv + 0.07 * Sv * (v.mat === 'feather' ? 1.5 : 1);
  if (v.mat === 'spin') Nv1 *= 0.8;
  const Nv = (v.n / 2) * Nv1 * 0.85 + drag.vanes / IN2_M2;
  items.push({ name: 'Fletching', N: Nv, x: v.dist + 0.35 * v.len, rear: true });
  const bodyN = 0.036 * geo.odIn * geo.LcIn;
  items.push({ name: 'Shaft crossflow', N: bodyN, x: geo.x0 + geo.LcIn / 2, rear: true });
  const Ap = (Math.PI / 4) * geo.pointDiaIn * geo.pointDiaIn;
  items.push({ name: 'Point / ferrule', N: 2 * Ap + drag.point / IN2_M2, x: L + Math.max(0.3, geo.pointLen * 0.55), rear: false });
  if (geo.pointCat === 'fixed') {
    const N1of = (cut) => {
      const hb = Math.max(0.05, cut / 2 - geo.pointDiaIn / 2);
      const Sb = 0.5 * hb * geo.bladeLenIn;
      const AR = (hb * hb) / Sb;
      return (Math.PI / 2) * AR * Sb + 0.07 * Sb;
    };
    const nMain = geo.blades - geo.nBleed;
    // 0.6: thin, often vented blades behind a ferrule produce less side force than solid fins (empirical)
    const Nb = 0.6 * ((nMain / 2) * N1of(geo.cutIn) + (geo.nBleed ? (geo.nBleed / 2) * N1of(geo.bleederIn) : 0));
    items.push({ name: 'Broadhead blades', N: Nb, x: L + geo.b0 + 0.35 * geo.bladeLenIn, rear: false });
  } else if (geo.pointCat === 'mech') items.push({ name: 'Closed mechanical blades', N: 0.12 * Math.pow(geo.flightDia / 0.45, 2), x: L + 0.8, rear: false });
  else if (geo.pointCat === 'judo') items.push({ name: 'Judo springs', N: 0.35, x: L + 0.6, rear: false });

  let sN = 0, sNx = 0, mF = 0, mR = 0, nF = 0, nR = 0;
  for (const it of items) {
    sN += it.N; sNx += it.N * it.x;
    const arm = it.x - bp;
    if (arm > 0) { mF += it.N * arm; nF += it.N; } else { mR += it.N * -arm; nR += it.N; }
  }
  const cp = sNx / sN;
  const margin = bp - cp;
  const ratio = mF / Math.max(1e-9, mR);
  let risk = 'Low';
  if (ratio > 0.85) risk = 'Severe';
  else if (ratio > 0.6) risk = 'High';
  else if (ratio > 0.35) risk = 'Moderate';
  return {
    items, cp, margin, marginPct: (margin / L) * 100, calibers: margin / geo.odIn, ratio, risk,
    Nf: nF, lf: nF > 0 ? mF / nF : 0, Nr: nR, lr: nR > 0 ? mR / nR : 0,
  };
}

// ---------------------------------------------------------------------------
// Spin from offset / helical fletching
// ---------------------------------------------------------------------------
export function spinModel(fl, odIn) {
  let ang = Math.abs(+fl.offset) + Math.abs(+fl.helical);
  if (fl.mat === 'feather' && +fl.helical === 0) ang += 1;
  if (fl.mat === 'spin') ang = Math.max(ang, 6);
  const rc = (odIn / 2 + 0.55 * +fl.h) * IN_M;
  const eta = 0.75;
  const k = (eta * Math.tan((ang * Math.PI) / 180)) / rc; // radians of roll per meter travelled
  const hand = fl.hand === 'left' ? 'left' : 'right';
  return { ang, rc, k, hand, rpmAt: (fps) => (k * fps * FPS_MS * 60) / (2 * Math.PI), revPerYd: (k * YD_M) / (2 * Math.PI) };
}

// ---------------------------------------------------------------------------
// Point-mass trajectory (2D), RK4. Returns samples every step.
// ---------------------------------------------------------------------------
export function flyPointMass(p, theta, xEnd) {
  const { v0, m, rho, cdaShaft, cdaRest, u0 } = p;
  let x = 0, y = 0, vx = v0 * Math.cos(theta), vy = v0 * Math.sin(theta), t = 0;
  const dt = 0.002;
  const out = [{ x, y, v: v0, t }];
  const acc = (vx_, vy_) => {
    const u = Math.hypot(vx_, vy_);
    const cda = cdaShaft * Math.pow(u / u0, -0.2) + cdaRest;
    const k = (0.5 * rho * cda * u) / m;
    return [-k * vx_, -k * vy_ - G];
  };
  while (x < xEnd && t < 6) {
    const a1 = acc(vx, vy);
    const a2 = acc(vx + 0.5 * dt * a1[0], vy + 0.5 * dt * a1[1]);
    const a3 = acc(vx + 0.5 * dt * a2[0], vy + 0.5 * dt * a2[1]);
    const a4 = acc(vx + dt * a3[0], vy + dt * a3[1]);
    x += dt * (vx + (dt / 6) * (a1[0] + a2[0] + a3[0]));
    y += dt * (vy + (dt / 6) * (a1[1] + a2[1] + a3[1]));
    vx += (dt / 6) * (a1[0] + 2 * a2[0] + 2 * a3[0] + a4[0]);
    vy += (dt / 6) * (a1[1] + 2 * a2[1] + 2 * a3[1] + a4[1]);
    t += dt;
    out.push({ x, y, v: Math.hypot(vx, vy), t });
  }
  return out;
}

export function sampleAt(traj, X) {
  for (let i = 1; i < traj.length; i++) {
    if (traj[i].x >= X) {
      const a = traj[i - 1], b = traj[i];
      const f = (X - a.x) / (b.x - a.x || 1);
      return { x: X, y: a.y + f * (b.y - a.y), v: a.v + f * (b.v - a.v), t: a.t + f * (b.t - a.t) };
    }
  }
  return null;
}

export function solveElevation(p, X, hs) {
  let t0 = 0.002, t1 = 0.03;
  const f = (th) => {
    const s = sampleAt(flyPointMass(p, th, X + 0.5), X);
    return s ? s.y - hs : -10;
  };
  let f0 = f(t0), f1 = f(t1);
  for (let i = 0; i < 30; i++) {
    if (Math.abs(f1) < 1e-5) break;
    const t2 = t1 - (f1 * (t1 - t0)) / (f1 - f0 || 1e-9);
    t0 = t1; f0 = f1; t1 = clamp(t2, -0.2, 0.6); f1 = f(t1);
  }
  return t1;
}

// ---------------------------------------------------------------------------
// Free-free bending modes of the shaft with component masses (Euler-Bernoulli FEM)
// ---------------------------------------------------------------------------
function jacobiEigen(A, n) {
  const V = Array.from({ length: n }, (_, i) => { const r = new Float64Array(n); r[i] = 1; return r; });
  for (let sweep = 0; sweep < 80; sweep++) {
    let off = 0, diag = 0;
    for (let p = 0; p < n; p++) { diag += A[p][p] * A[p][p]; for (let q = p + 1; q < n; q++) off += A[p][q] * A[p][q]; }
    if (off < 1e-24 * diag) break;
    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = A[p][q];
        if (Math.abs(apq) < 1e-300) continue;
        const theta = (A[q][q] - A[p][p]) / (2 * apq);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let k = 0; k < n; k++) {
          const akp = A[k][p], akq = A[k][q];
          A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = A[p][k], aqk = A[q][k];
          A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk;
        }
        for (let k = 0; k < n; k++) {
          const vkp = V[k][p], vkq = V[k][q];
          V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq;
        }
      }
    }
  }
  return { values: Array.from({ length: n }, (_, i) => A[i][i]), V };
}

export function bendingModes(B, defl, parts, nEl = 20) {
  if (!defl) return null;
  const { x0, L, sh } = B;
  const Lc = (L - x0) * IN_M;
  const le = Lc / nEl;
  const EI = 2.546 / defl; // N m^2 from ATA spine test (1.94 lb over 28 in span)
  const mu = (sh.gpi * GR_KG) / IN_M;
  const n = 2 * (nEl + 1);
  const K = Array.from({ length: n }, () => new Float64Array(n));
  const M = Array.from({ length: n }, () => new Float64Array(n));
  const k = EI / (le * le * le);
  const ke = [[12, 6 * le, -12, 6 * le], [6 * le, 4 * le * le, -6 * le, 2 * le * le], [-12, -6 * le, 12, -6 * le], [6 * le, 2 * le * le, -6 * le, 4 * le * le]];
  const mc = (mu * le) / 420;
  const me = [[156, 22 * le, 54, -13 * le], [22 * le, 4 * le * le, 13 * le, -3 * le * le], [54, 13 * le, 156, -22 * le], [-13 * le, -3 * le * le, -22 * le, 4 * le * le]];
  for (let e = 0; e < nEl; e++) {
    const idx = [2 * e, 2 * e + 1, 2 * e + 2, 2 * e + 3];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      K[idx[i]][idx[j]] += k * ke[i][j];
      M[idx[i]][idx[j]] += mc * me[i][j];
    }
  }
  const nodeOf = (xin) => clamp(Math.round(((xin - x0) / (L - x0)) * nEl), 0, nEl);
  for (const p of parts) {
    if (p.key === 'shaft') continue;
    const mkg = p.gr * GR_KG;
    if (p.len && p.len > 0.8 && !p.point) {
      const a = nodeOf(p.x - p.len / 2), b = nodeOf(p.x + p.len / 2);
      const cnt = b - a + 1;
      for (let i = a; i <= b; i++) M[2 * i][2 * i] += mkg / cnt;
    } else {
      const i = nodeOf(p.x);
      M[2 * i][2 * i] += mkg;
      const xi = x0 + (i / nEl) * (L - x0);
      const off = (p.x - xi) * IN_M;
      M[2 * i + 1][2 * i + 1] += mkg * off * off;
    }
  }
  // Cholesky of M
  const Lm = Array.from({ length: n }, () => new Float64Array(n));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = M[i][j];
      for (let q = 0; q < j; q++) sum -= Lm[i][q] * Lm[j][q];
      if (i === j) Lm[i][i] = Math.sqrt(Math.max(sum, 1e-30));
      else Lm[i][j] = sum / Lm[j][j];
    }
  }
  const fwd = (b) => { const y = new Float64Array(n); for (let i = 0; i < n; i++) { let sum = b[i]; for (let q = 0; q < i; q++) sum -= Lm[i][q] * y[q]; y[i] = sum / Lm[i][i]; } return y; };
  const bwd = (b) => { const y = new Float64Array(n); for (let i = n - 1; i >= 0; i--) { let sum = b[i]; for (let q = i + 1; q < n; q++) sum -= Lm[q][i] * y[q]; y[i] = sum / Lm[i][i]; } return y; };
  const Y = [];
  for (let j = 0; j < n; j++) { const col = new Float64Array(n); for (let i = 0; i < n; i++) col[i] = K[i][j]; Y.push(fwd(col)); }
  const A = Array.from({ length: n }, () => new Float64Array(n));
  for (let j = 0; j < n; j++) { const row = new Float64Array(n); for (let i = 0; i < n; i++) row[i] = Y[i][j]; const z = fwd(row); for (let i = 0; i < n; i++) A[i][j] = z[i]; }
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const a = 0.5 * (A[i][j] + A[j][i]); A[i][j] = a; A[j][i] = a; }
  const { values, V } = jacobiEigen(A, n);
  const order = values.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const modes = [];
  for (let m = 2; m < Math.min(n, 5); m++) {
    const [lam, idx] = order[m];
    const yv = new Float64Array(n); for (let i = 0; i < n; i++) yv[i] = V[i][idx];
    const phi = bwd(yv);
    const w = []; let mx = 0;
    for (let i = 0; i <= nEl; i++) { w.push(phi[2 * i]); mx = Math.max(mx, Math.abs(phi[2 * i])); }
    const shape = w.map((val, i) => ({ x: x0 + (i / nEl) * (L - x0), w: val / (mx || 1) }));
    if (shape[shape.length - 1].w < 0) shape.forEach((q) => (q.w = -q.w));
    const nodes = [];
    for (let i = 1; i < shape.length; i++) {
      const a = shape[i - 1], b = shape[i];
      if (a.w === 0 || a.w * b.w < 0) nodes.push(a.x + (b.x - a.x) * (a.w / (a.w - b.w)));
    }
    modes.push({ f: Math.sqrt(Math.max(lam, 0)) / (2 * Math.PI), shape, nodes });
  }
  return { modes, EI, mu };
}

// ---------------------------------------------------------------------------
// Point weight needed for a target FOC
// ---------------------------------------------------------------------------
export function pointForFoc(parts, L, focTarget) {
  let S = 0, Mm = 0, xp = L + 0.3;
  for (const p of parts) { if (p.key === 'point') { xp = p.x; continue; } S += p.gr * p.x; Mm += p.gr; }
  const bpT = L * (0.5 + focTarget / 100);
  if (xp <= bpT) return null;
  const w = (Mm * bpT - S) / (xp - bpT);
  return w > 0 ? w : null;
}

// ---------------------------------------------------------------------------
// Main compute
// ---------------------------------------------------------------------------
export function compute(st, opts = {}) {
  const P = getPurpose(st.purpose);
  const bt = getBowType(st.bow.type);
  const B = buildParts(st);
  const { parts, L, sh, pt } = B;
  const mp = massProps(parts);
  const total = mp.total;
  const foc = ((mp.bp - L / 2) / L) * 100;
  const sreq = spineRequired(st, mp.front, mp.rear);
  const ratio = sreq && sh.defl ? sh.defl / sreq.defl : null;
  const v0 = launchSpeed(st, total);
  const ke = (total * v0 * v0) / KE_DIV;
  const mom = (total * v0) / MOM_DIV;
  const gpp = total / Math.max(1, +st.bow.drawWeight);
  const R = {
    st, P, bt, B, parts, L, sh, pt, total, grams: total * GR_G, bp: mp.bp, bpFromTip: L - mp.bp, foc, I: mp.I,
    frontGr: mp.front, rearGr: mp.rear, spine: { req: sreq, ratio, verdict: spineVerdict(ratio), shaftDefl: sh.defl },
    v0, ke, mom, gpp, keClass: KE_CLASSES.find((c) => ke >= c.min && ke < c.max),
  };
  if (opts.quick) return R;

  const A = air(+st.env.altitudeFt, +st.env.tempF);
  const geo = arrowGeometry(st, B);
  const u0 = v0 * FPS_MS;
  const drag = dragAreas(geo, u0, A.nu);
  const stab = stability(geo, mp.bp, drag);
  const spin = spinModel(st.fletch, sh.od);
  if (opts.lite) { Object.assign(R, { air: A, geo, drag, stab, spin }); return R; }
  const m = total * GR_KG;
  const pm = { v0: u0, m, rho: A.rho, cdaShaft: drag.shaft, cdaRest: drag.total - drag.shaft, u0 };
  const hs = +st.env.sightHeight * IN_M;
  const zeroX = +st.env.zeroYd * YD_M;
  const thZero = solveElevation(pm, zeroX, hs);
  const trajZero = flyPointMass(pm, thZero, 110 * YD_M);
  const windMs = +st.env.windMph * 0.44704;
  const table = [];
  for (let yd = 10; yd <= 100; yd += 10) {
    const X = yd * YD_M;
    const smp = sampleAt(trajZero, X);
    if (!smp) break;
    const vf = smp.v / FPS_MS;
    const th = solveElevation(pm, X, hs);
    table.push({
      yd, fps: vf, ke: (total * vf * vf) / KE_DIV, mom: (total * vf) / MOM_DIV, t: smp.t,
      drop: (smp.y - hs) / IN_M, pinGap: (th - thZero) * +st.env.eyeToPin,
      drift: (windMs * (smp.t - X / u0)) / IN_M, thetaDeg: (th * 180) / Math.PI,
    });
  }
  let apex = 0, apexYd = 0;
  for (const q of trajZero) { if (q.x > zeroX * 1.2) break; const h = (q.y - hs) / IN_M; if (h > apex) { apex = h; apexYd = q.x / YD_M; } }

  // Max point blank range for the purpose vital zone
  const face = FACES[P.face] || FACES.v8;
  let mpbr = null;
  if (face.vital) {
    const rv = face.vital * IN_M;
    let lo = 0.0, hi = 0.15;
    const apexOf = (th) => { const tr = flyPointMass(pm, th, 150 * YD_M); let mx = -1; for (const q of tr) mx = Math.max(mx, q.y - hs); return { mx, tr }; };
    let best = null;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      const r = apexOf(mid);
      if (r.mx > rv) hi = mid; else { lo = mid; best = r.tr; }
    }
    if (best) {
      let near = 0, far = null, zero = null, seenAbove = false;
      for (let i = 1; i < best.length; i++) {
        const a = best[i - 1], b = best[i];
        if (a.y - hs < -rv && b.y - hs >= -rv) near = b.x;
        if (a.y - hs < 0 && b.y - hs >= 0) seenAbove = true;
        if (seenAbove && a.y - hs >= 0 && b.y - hs < 0 && zero == null) zero = b.x;
        if (a.y - hs >= -rv && b.y - hs < -rv && b.x > near) { far = b.x; break; }
      }
      if (far) mpbr = { near: near / YD_M, far: far / YD_M, zero: zero ? zero / YD_M : null, vital: face.vital * 2 };
    }
  }

  const modes = bendingModes(B, sh.defl, parts);
  // field point twin (same weight) for comparisons
  const geoFP = { ...geo, pointCat: 'field', pointDiaIn: sh.od, pointLen: 0.85, blades: 0, cutIn: 0 };
  const dragFP = dragAreas(geoFP, u0, A.nu);
  const stabFP = stability(geoFP, mp.bp, dragFP);

  Object.assign(R, { air: A, geo, drag, stab, spin, table, thZero, trajZero, hs, zeroX, apex, apexYd, mpbr, face, modes, pm, dragFP, stabFP, windMs });
  const tg = targetsFor(P, bt);
  R.targets = tg;
  R.focTargets = [tg.foc[0], (tg.foc[0] + tg.foc[1]) / 2, tg.foc[1]].map((f) => ({ foc: f, point: pointForFoc(parts, L, f) }));
  R.checks = checks(R);
  return R;
}

// ---------------------------------------------------------------------------
// Rules, purpose targets and advice
// ---------------------------------------------------------------------------
export function checks(R) {
  const out = [];
  const { st, P, bt, sh, gpp, foc, ke, mom, total, v0 } = R;
  const add = (cls, title, text) => out.push({ cls, title, text });
  // Spine
  if (R.spine.ratio != null) {
    const r = R.spine.ratio, req = R.spine.req;
    const need = Math.round(req.defl * 1000);
    const vd = R.spine.verdict;
    let txt = `This shaft deflects ${(sh.defl).toFixed(3)} in. Your setup wants about ${(req.defl).toFixed(3)} in (spine near ${need}). Ratio ${(r).toFixed(2)}.`;
    if (vd.key === 'weak' || vd.key === 'weak2') txt += ' Go one size stiffer, use a lighter point or insert, or cut the arrow shorter.';
    if (vd.key === 'stiff2') txt += ' Go one size weaker, add point weight, or leave the arrow longer.';
    if (vd.key === 'stiff' && P.group !== 'hunt') txt += ' Fine for most setups; for target tuning you may want the next weaker size.';
    add(vd.cls, `Spine: ${vd.label}`, txt);
  } else add('info', 'Spine', 'Crossbow bolts are not spine matched. Use the bolt the crossbow maker specifies.');

  // Maker minimum weight
  if (!bt.trad && !bt.xbow) {
    if (gpp < 5) add('bad', 'Below 5 grains per pound', `This arrow is ${gpp.toFixed(2)} gr/lb. Most compound makers require at least 5 gr/lb. Shooting lighter risks damage and voids warranties.`);
    else add('good', 'Bow maker minimum', `${gpp.toFixed(2)} gr/lb (5.0 minimum for most compounds).`);
  } else if (bt.trad) {
    if (gpp < 8) add('warn', 'Light for a traditional bow', `${gpp.toFixed(2)} gr/lb. Many recurve and longbow makers want 8 to 9 gr/lb or more. Check your bow maker's minimum.`);
    else add('good', 'Traditional bow weight', `${gpp.toFixed(2)} gr/lb.`);
  } else {
    if (total < +st.bow.xbowBolt) add('warn', 'Crossbow bolt weight', `Bolt is ${total.toFixed(0)} gr. Check your crossbow maker's minimum bolt weight before shooting it.`);
    else add('good', 'Crossbow bolt weight', `${total.toFixed(0)} gr bolt.`);
  }

  // Purpose targets
  const tg = targetsFor(P, bt);
  if (tg.gpp && tg.gpp[2] > 0 && !bt.xbow) {
    const [lo, id, hi] = tg.gpp;
    if (gpp < lo) add('warn', 'Arrow weight for this use', `${gpp.toFixed(2)} gr/lb is light for ${P.label.toLowerCase()} (aim for ${lo} to ${hi}, about ${id}).`);
    else if (gpp > hi) add('warn', 'Arrow weight for this use', `${gpp.toFixed(2)} gr/lb is heavy for ${P.label.toLowerCase()} (${lo} to ${hi} is typical). Expect more drop.`);
    else add('good', 'Arrow weight for this use', `${gpp.toFixed(2)} gr/lb is in the ${lo} to ${hi} range.`);
  }
  if (P.weightMin && total < P.weightMin) add('warn', 'Total weight', `${total.toFixed(0)} gr. For ${P.label.toLowerCase()} many guides want ${P.weightMin} gr or more.`);
  const [f0, f1] = tg.foc;
  const fp = R.focTargets ? R.focTargets.find((q) => q.foc === (f0 + f1) / 2) : null;
  if (foc < f0) add('warn', 'FOC low', `FOC ${foc.toFixed(1)}%. Target ${f0} to ${f1}%.${fp && fp.point ? ` About ${Math.round(fp.point)} gr up front (point) would put you near ${((f0 + f1) / 2).toFixed(1)}%.` : ''}`);
  else if (foc > f1) add('info', 'FOC high', `FOC ${foc.toFixed(1)}%. Above the usual ${f0} to ${f1}% for this use. Fine for penetration builds (19%+ is called extreme FOC), but trajectory and spine need a check.`);
  else add('good', 'FOC', `${foc.toFixed(1)}% is inside the ${f0} to ${f1}% target.`);
  if (P.ke) {
    if (ke < P.ke) add(ke < P.ke * 0.75 ? 'bad' : 'warn', 'Kinetic energy', `${ke.toFixed(1)} ft-lb at the bow. Target ${P.ke}+ for ${P.label.toLowerCase()}. Easton class: ${R.keClass.label}.`);
    else add('good', 'Kinetic energy', `${ke.toFixed(1)} ft-lb at the bow. Easton class: ${R.keClass.label}.`);
  }
  if (P.mom) {
    if (mom < P.mom) add('warn', 'Momentum', `${mom.toFixed(3)} slug ft/s. Rule of thumb for this game is about ${P.mom}+ (no official standard exists).`);
    else add('good', 'Momentum', `${mom.toFixed(3)} slug ft/s (rule of thumb for this game: ${P.mom}+).`);
  }

  // Tournament rules
  for (const key of P.rules || []) {
    const rule = RULES[key];
    if (!rule) continue;
    const probs = [];
    if (rule.maxDia && sh.od > rule.maxDia + 1e-6) probs.push(`shaft ${sh.od.toFixed(3)} in is over ${rule.maxDia} in`);
    if (rule.maxSpeed) {
      const lim = rule.maxSpeed * (1 + (rule.speedTol || 0));
      if (v0 > lim) probs.push(`predicted ${v0.toFixed(0)} fps is over ${rule.maxSpeed} fps`);
      else if (v0 > rule.maxSpeed - 4) probs.push(`predicted ${v0.toFixed(0)} fps is within 4 fps of the ${rule.maxSpeed} fps limit, chrono it`);
    }
    if (rule.minGpp && gpp < rule.minGpp) probs.push(`${gpp.toFixed(2)} gr/lb is under ${rule.minGpp}`);
    if (rule.compoundMaxDraw && st.bow.type === 'compound' && +st.bow.drawWeight > rule.compoundMaxDraw) probs.push(`draw weight over ${rule.compoundMaxDraw} lb`);
    if (rule.maxDraw && +st.bow.drawWeight > rule.maxDraw) probs.push(`draw weight over ${rule.maxDraw} lb`);
    const fail = probs.some((p) => p.includes('over') || p.includes('under'));
    add(probs.length === 0 ? 'good' : fail ? 'bad' : 'warn', `Rules: ${rule.label}`, probs.length ? probs.join('; ') + '. ' + rule.note : `Passes. ${rule.note}`);
  }

  // Broadhead flight
  if (R.stab && (R.pt.cat === 'fixed' || R.pt.cat === 'judo')) {
    const s = R.stab;
    const cls = s.risk === 'Low' ? 'good' : s.risk === 'Moderate' ? 'warn' : 'bad';
    add(cls, `Broadhead steering: ${s.risk}`, `Front-to-rear steering ratio ${s.ratio.toFixed(2)}. ${s.risk === 'Low' ? 'Fletching has plenty of control.' : s.risk === 'Moderate' ? 'Normal for fixed blades. Tune so broadheads and field points group together.' : 'The head has a lot of steering. Use taller or longer vanes, 4 fletch, more helical, a smaller cut, more FOC, or a mechanical.'}`);
  }
  if (R.stab && R.stab.margin < 0) add('bad', 'Aerodynamically unstable', 'The center of pressure is ahead of the balance point. Increase fletching or add front weight.');

  if (R.sh.odEst) add('info', 'Shaft diameter estimated', 'This size has no published outside diameter, so it was estimated from GPI and inside diameter. Weight and spine numbers are not affected.');
  if (st.bow.type === 'compound' && !st.bow.chronoOn) add('info', 'Speed is predicted', 'Speed comes from IBO, draw weight, draw length and arrow weight. Turn on "I chronographed it" with a real reading for exact numbers.');
  return out;
}
