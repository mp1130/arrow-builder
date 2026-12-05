// Arrow Lab shot simulator: rigid-body arrow flight with weathercocking, broadhead steering,
// spin, wind and drag, run many times with random errors (Monte Carlo).
import { GR_KG, IN_M, IN2_M2, FPS_MS, YD_M } from './physics.js';

const G = 9.80665;
const MOA = 2.908882e-4; // radians
const DEG = Math.PI / 180;
const MPH = 0.44704;

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(rng) {
  let u = 0;
  while (u === 0) u = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

export const SKILL = {
  pro: { label: 'Pro / tournament shooter', moa: 0.7 },
  skilled: { label: 'Skilled hunter', moa: 1.8 },
  average: { label: 'Average archer', moa: 3.2 },
  beginner: { label: 'Beginner', moa: 5.5 },
};
export const TUNE = {
  perfect: { label: 'Bullet hole (perfect)', bias: 0.0, sd: 0.15 },
  good: { label: 'Good', bias: 0.4, sd: 0.3 },
  fair: { label: 'Fair (small tears)', bias: 1.0, sd: 0.5 },
  poor: { label: 'Poor (big tears)', bias: 2.0, sd: 0.9 },
};
export const ALIGN = {
  perfect: { label: 'Spins perfect', deg: 0.03 },
  good: { label: 'Slight wobble', deg: 0.12 },
  wobble: { label: 'Visible wobble', deg: 0.35 },
};
export const RANGE = {
  known: { label: 'Known distance', sd: 0 },
  finder: { label: 'Rangefinder (about 0.5 yd)', sd: 0.5 },
  guess: { label: 'Guessing (about 3 yd)', sd: 3 },
};

export function arrowParams(R, variant = 'current') {
  const fp = variant === 'field';
  const stab = fp ? R.stabFP : R.stab;
  const drag = fp ? R.dragFP : R.drag;
  return {
    m: R.total * GR_KG,
    I: R.I * GR_KG * IN_M * IN_M,
    rho: R.air.rho,
    cdaShaft: drag.shaft,
    cdaRest: drag.total - drag.shaft,
    u0: R.v0 * FPS_MS,
    Nv: stab.Nr * IN2_M2, lv: stab.lr * IN_M,
    Nf: stab.Nf * IN2_M2, lf: stab.lf * IN_M,
    spinK: R.spin.k, tauS: 0.05, extraDamp: 1.0,
    trim: 0, trimPhase: 0, wind: [0, 0, 0],
  };
}

// state: 0-2 pos, 3-5 vel, 6-8 axis e, 9-11 angular velocity, 12 roll angle, 13 roll rate
function deriv(s, d, P) {
  const vax = s[3] - P.wind[0], vay = s[4] - P.wind[1], vaz = s[5] - P.wind[2];
  const u = Math.hypot(vax, vay, vaz);
  const ux = vax / u, uy = vay / u, uz = vaz / u;
  const q = 0.5 * P.rho * u * u;
  const cda = P.cdaShaft * Math.pow(u / P.u0, -0.2) + P.cdaRest;
  let ex = s[6], ey = s[7], ez = s[8];
  const en = Math.hypot(ex, ey, ez); ex /= en; ey /= en; ez /= en;
  const ed = ex * ux + ey * uy + ez * uz;
  const ax = ex - ed * ux, ay = ey - ed * uy, az = ez - ed * uz;
  const wx = s[9], wy = s[10], wz = s[11];
  const cx = wy * ez - wz * ey, cy = wz * ex - wx * ez, cz = wx * ey - wy * ex;
  let tx = 0, ty = 0, tz = 0;
  if (P.trim) {
    let n1x = ey, n1y = -ex;
    const nn = Math.hypot(n1x, n1y) || 1; n1x /= nn; n1y /= nn;
    const n2x = -ez * n1y, n2y = ez * n1x, n2z = ex * n1y - ey * n1x;
    const ph = s[12] + P.trimPhase, c = Math.cos(ph), sn = Math.sin(ph);
    tx = P.trim * (c * n1x + sn * n2x); ty = P.trim * (c * n1y + sn * n2y); tz = P.trim * (sn * n2z);
  }
  const kv = P.lv / u, kf = P.lf / u;
  const qv = q * P.Nv, qf = q * P.Nf;
  const Fvx = qv * (ax + cx * kv), Fvy = qv * (ay + cy * kv), Fvz = qv * (az + cz * kv);
  const Ffx = qf * (ax - cx * kf + tx), Ffy = qf * (ay - cy * kf + ty), Ffz = qf * (az - cz * kf + tz);
  const D = q * cda;
  d[0] = s[3]; d[1] = s[4]; d[2] = s[5];
  d[3] = (-D * ux + Fvx + Ffx) / P.m;
  d[4] = (-D * uy + Fvy + Ffy) / P.m;
  d[5] = (-D * uz + Fvz + Ffz) / P.m - G;
  const gx = P.lf * Ffx - P.lv * Fvx, gy = P.lf * Ffy - P.lv * Fvy, gz = P.lf * Ffz - P.lv * Fvz;
  const damp = (P.extraDamp * q * (P.Nv * P.lv * P.lv + P.Nf * P.lf * P.lf)) / u;
  let Mx = ey * gz - ez * gy - damp * wx;
  let My = ez * gx - ex * gz - damp * wy;
  let Mz = ex * gy - ey * gx - damp * wz;
  Mx /= P.I; My /= P.I; Mz /= P.I;
  const dd = Mx * ex + My * ey + Mz * ez;
  d[9] = Mx - dd * ex; d[10] = My - dd * ey; d[11] = Mz - dd * ez;
  d[6] = cx; d[7] = cy; d[8] = cz;
  d[12] = s[13];
  d[13] = (P.spinK * u - s[13]) / P.tauS;
}

const K1 = new Float64Array(14), K2 = new Float64Array(14), K3 = new Float64Array(14), K4 = new Float64Array(14), TMP = new Float64Array(14);

// Fly one arrow to downrange distance X (m). init: {theta, yaw, speed, ay, az, wy, wz}
export function flyRigid(P, init, X, record = false) {
  const s = new Float64Array(14);
  const ct = Math.cos(init.theta), st = Math.sin(init.theta), cy = Math.cos(init.yaw), sy = Math.sin(init.yaw);
  const dx = ct * cy, dy = ct * sy, dz = st;
  s[3] = init.speed * dx; s[4] = init.speed * dy; s[5] = init.speed * dz;
  // perpendicular unit vectors: right (yaw) and up (pitch)
  const rx = -sy, ry = cy, rz = 0;
  const upx = -st * cy, upy = -st * sy, upz = ct;
  let ex = dx + (init.ay || 0) * rx + (init.az || 0) * upx;
  let ey = dy + (init.ay || 0) * ry + (init.az || 0) * upy;
  let ez = dz + (init.ay || 0) * rz + (init.az || 0) * upz;
  const en = Math.hypot(ex, ey, ez);
  s[6] = ex / en; s[7] = ey / en; s[8] = ez / en;
  s[9] = (init.wy || 0) * upx + (init.wz || 0) * rx;
  s[10] = (init.wy || 0) * upy + (init.wz || 0) * ry;
  s[11] = (init.wy || 0) * upz + (init.wz || 0) * rz;
  s[12] = 0; s[13] = 0;
  const path = record ? [[0, 0, 0]] : null;
  let t = 0, step = 0;
  const prev = new Float64Array(14);
  while (s[0] < X && t < 4) {
    const dt = t < 0.15 ? 0.0004 : 0.0008;
    prev.set(s);
    deriv(s, K1, P);
    for (let i = 0; i < 14; i++) TMP[i] = s[i] + 0.5 * dt * K1[i];
    deriv(TMP, K2, P);
    for (let i = 0; i < 14; i++) TMP[i] = s[i] + 0.5 * dt * K2[i];
    deriv(TMP, K3, P);
    for (let i = 0; i < 14; i++) TMP[i] = s[i] + dt * K3[i];
    deriv(TMP, K4, P);
    for (let i = 0; i < 14; i++) s[i] += (dt / 6) * (K1[i] + 2 * K2[i] + 2 * K3[i] + K4[i]);
    const n = Math.hypot(s[6], s[7], s[8]); s[6] /= n; s[7] /= n; s[8] /= n;
    t += dt; step++;
    if (record && step % 10 === 0) path.push([s[0], s[1], s[2]]);
  }
  const f = (X - prev[0]) / (s[0] - prev[0] || 1);
  const y = prev[1] + f * (s[1] - prev[1]);
  const z = prev[2] + f * (s[2] - prev[2]);
  const speed = Math.hypot(s[3], s[4], s[5]);
  if (record) path.push([X, y, z]);
  // angle of attack at impact (deg)
  const ux = s[3] - P.wind[0], uy = s[4] - P.wind[1], uz = s[5] - P.wind[2];
  const uu = Math.hypot(ux, uy, uz);
  const cosA = (s[6] * ux + s[7] * uy + s[8] * uz) / uu;
  return { y, z, t, speed, path, aoa: Math.acos(Math.min(1, cosA)) / DEG, rpm: (s[13] * 60) / (2 * Math.PI) };
}

function solveTheta(P, init, X, zTarget) {
  let t0 = 0.002, t1 = 0.03;
  const f = (th) => flyRigid(P, { ...init, theta: th }, X).z - zTarget;
  let f0 = f(t0), f1 = f(t1);
  for (let i = 0; i < 25; i++) {
    if (Math.abs(f1) < 2e-5) break;
    const t2 = t1 - (f1 * (t1 - t0)) / (f1 - f0 || 1e-9);
    t0 = t1; f0 = f1; t1 = Math.max(-0.2, Math.min(0.6, t2)); f1 = f(t1);
  }
  return t1;
}

export const DEFAULT_SIM = {
  yd: 40, shots: 100, skill: 'skilled', aimMoa: 1.8, speedSd: 1.2, tune: 'good', align: 'good', set: 'dozen',
  windMph: 0, gustMph: 2, holdWind: false, range: 'finder', sightIn: 'same', compareFP: true, seed: 7, onePath: 100,
};

// Prepare a run: sight-in solution and per-arrow imperfections.
export function prepare(R, o) {
  const X = o.yd * YD_M;
  const hs = R.hs;
  const tune = TUNE[o.tune] || TUNE.good;
  const rngB = mulberry32((o.seed || 1) * 977 + 13);
  const ang = rngB() * 2 * Math.PI;
  const bias = { ay: tune.bias * DEG * Math.cos(ang), az: tune.bias * DEG * Math.sin(ang), dirDeg: (ang * 180) / Math.PI };
  const sightVariant = o.sightIn === 'field' ? 'field' : 'current';
  const Ps = arrowParams(R, sightVariant);
  const base = { yaw: 0, speed: Ps.u0, ay: bias.ay, az: bias.az };
  const theta = solveTheta(Ps, base, X, hs);
  const theta2 = solveTheta(Ps, { ...base, theta }, X + YD_M, hs);
  const nominal = flyRigid(Ps, { ...base, theta }, X);
  let windOff = 0;
  if (o.holdWind && o.windMph) {
    const Pw = { ...Ps, wind: [0, o.windMph * MPH, 0] };
    windOff = flyRigid(Pw, { ...base, theta }, X).y - nominal.y;
  }
  // per arrow imperfections for a dozen
  const sh = R.sh.shaft;
  const rngA = mulberry32((o.seed || 1) * 7919 + 3);
  const align = ALIGN[o.align] || ALIGN.good;
  const straight = parseFloat(String(sh.straight).replace(/[^0-9.]/g, '')) || 0.003;
  const tolGr = (sh.wtTol || 1) + 0.6;
  const arrows = [];
  const nArrows = o.set === 'single' ? 1 : 12;
  for (let k = 0; k < nArrows; k++) {
    const trimDeg = o.set === 'single' ? align.deg : Math.abs(gauss(rngA)) * align.deg + rngA() * ((2 * straight) / R.B.Lc) / DEG;
    arrows.push({
      dm: o.set === 'single' ? 0 : (rngA() * 2 - 1) * tolGr,
      trim: trimDeg * DEG,
      phase: rngA() * 2 * Math.PI,
    });
  }
  return { X, hs, theta, dTheta: theta2 - theta, nominal, bias, windOff, arrows, sightVariant };
}

// Run n shots. factors limits which random errors are on (for the "what opens the group" breakdown).
export function runShots(R, o, prep, variant = 'current', n = o.shots, factors = null, seedOffset = 0, record = true) {
  const on = factors || { aim: true, speed: true, tune: true, arrows: true, wind: true, range: true };
  const rng = mulberry32((o.seed || 1) * 31 + seedOffset);
  const P0 = arrowParams(R, variant);
  const tune = TUNE[o.tune] || TUNE.good;
  const aimSd = (o.aimMoa || 0) * MOA;
  const rangeSd = (RANGE[o.range] || RANGE.known).sd;
  const shots = [];
  for (let i = 0; i < n; i++) {
    const arrowIdx = i % prep.arrows.length;
    const ar = prep.arrows[arrowIdx];
    const P = { ...P0 };
    const g = () => gauss(rng);
    const aimY = on.aim ? g() * aimSd : 0, aimZ = on.aim ? g() * aimSd : 0;
    const vSd = on.speed ? g() * (o.speedSd || 0) * FPS_MS : 0;
    let speed = P0.u0 + vSd;
    if (on.arrows && ar.dm) {
      const m2 = P0.m + ar.dm * GR_KG;
      speed *= Math.sqrt((P0.m + 100 * GR_KG) / (m2 + 100 * GR_KG));
      P.m = m2;
    }
    P.trim = on.arrows ? ar.trim : 0;
    P.trimPhase = ar.phase;
    const wind = (on.wind ? (o.windMph || 0) + g() * (o.gustMph || 0) : 0) * MPH;
    P.wind = [0, wind, 0];
    const rErr = on.range ? g() * rangeSd : 0;
    const theta = prep.theta + prep.dTheta * rErr + aimZ;
    const sdA = on.tune ? tune.sd * DEG : 0;
    const init = {
      theta, yaw: aimY, speed,
      ay: prep.bias.ay + g() * sdA, az: prep.bias.az + g() * sdA,
      wy: on.tune ? g() * sdA * 20 : 0, wz: on.tune ? g() * sdA * 20 : 0,
    };
    const r = flyRigid(P, init, prep.X, record && i < (o.onePath || 100));
    shots.push({
      y: (r.y - prep.nominal.y - prep.windOff) / IN_M,
      z: (r.z - prep.hs) / IN_M,
      arrow: arrowIdx, fps: r.speed / FPS_MS, t: r.t, aoa: r.aoa, rpm: r.rpm, range: rErr, wind: wind / MPH,
      path: r.path ? r.path.map((p) => [p[0], (p[1] - (prep.nominal.y + prep.windOff) * (p[0] / prep.X)), p[2]]) : null,
    });
  }
  return shots;
}

export function groupStats(shots, face) {
  const n = shots.length;
  if (!n) return null;
  let mx = 0, mz = 0;
  for (const s of shots) { mx += s.y; mz += s.z; }
  mx /= n; mz /= n;
  let sx = 0, sz = 0, mr = 0;
  const radAim = [];
  for (const s of shots) {
    sx += (s.y - mx) ** 2; sz += (s.z - mz) ** 2;
    mr += Math.hypot(s.y - mx, s.z - mz);
    radAim.push(Math.hypot(s.y, s.z));
  }
  let es = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) es = Math.max(es, Math.hypot(shots[i].y - shots[j].y, shots[i].z - shots[j].z));
  radAim.sort((a, b) => a - b);
  const out = { n, mpiX: mx, mpiZ: mz, sdX: Math.sqrt(sx / n), sdZ: Math.sqrt(sz / n), meanRadius: mr / n, es, cep50: radAim[Math.floor(n * 0.5)], r90: radAim[Math.min(n - 1, Math.floor(n * 0.9))] };
  if (face && face.vital) out.inVital = (radAim.filter((r) => r <= face.vital).length / n) * 100;
  if (face && face.rings) {
    let tot = 0, xs = 0;
    for (const s of shots) {
      const r = Math.hypot(s.y, s.z);
      let sc = 0;
      for (const ring of face.rings) if (r <= ring.r) sc = Math.max(sc, ring.score);
      tot += sc;
      if (face.x && r <= face.x) xs++;
    }
    out.avgScore = tot / n; out.xCount = xs; out.maxScore = face.rings[0].score;
  }
  return out;
}

// Contribution of each error source (spread about its own center, inches)
export function attribution(R, o, prep, variant = 'current') {
  const n = 60;
  const keys = [
    ['aim', 'Your aim and release'],
    ['speed', 'Speed and arrow weight'],
    ['tune', 'Bow tune / launch'],
    ['arrows', 'Straightness and head alignment'],
    ['wind', 'Wind and gusts'],
    ['range', 'Range estimation'],
  ];
  const out = [];
  keys.forEach(([k, label], i) => {
    const f = { aim: false, speed: false, tune: false, arrows: false, wind: false, range: false };
    f[k] = true;
    if (k === 'speed') f.arrows = false;
    const shots = runShots(R, o, prep, variant, n, f, 1000 + i * 17, false);
    const st = groupStats(shots);
    out.push({ key: k, label, meanRadius: st.meanRadius, sdX: st.sdX, sdZ: st.sdZ, offX: st.mpiX, offZ: st.mpiZ });
  });
  return out;
}

// Deterministic flight sampled at several distances (m). Used for the wind drift column.
export function flyProfile(P, init, xs) {
  const out = [];
  let k = 0;
  const s = new Float64Array(14);
  const ct = Math.cos(init.theta), st = Math.sin(init.theta);
  s[3] = init.speed * ct; s[5] = init.speed * st;
  s[6] = ct; s[8] = st;
  const prev = new Float64Array(14);
  let t = 0;
  const xEnd = xs[xs.length - 1];
  while (s[0] < xEnd && t < 5 && k < xs.length) {
    const dt = t < 0.15 ? 0.0004 : 0.0008;
    prev.set(s);
    deriv(s, K1, P);
    for (let i = 0; i < 14; i++) TMP[i] = s[i] + 0.5 * dt * K1[i];
    deriv(TMP, K2, P);
    for (let i = 0; i < 14; i++) TMP[i] = s[i] + 0.5 * dt * K2[i];
    deriv(TMP, K3, P);
    for (let i = 0; i < 14; i++) TMP[i] = s[i] + dt * K3[i];
    deriv(TMP, K4, P);
    for (let i = 0; i < 14; i++) s[i] += (dt / 6) * (K1[i] + 2 * K2[i] + 2 * K3[i] + K4[i]);
    const n = Math.hypot(s[6], s[7], s[8]); s[6] /= n; s[7] /= n; s[8] /= n;
    t += dt;
    while (k < xs.length && s[0] >= xs[k]) {
      const f = (xs[k] - prev[0]) / (s[0] - prev[0] || 1);
      out.push({ x: xs[k], y: prev[1] + f * (s[1] - prev[1]), z: prev[2] + f * (s[2] - prev[2]), t: t - dt + f * dt });
      k++;
    }
  }
  return out;
}

// Crosswind drift at each table distance using the full flight model (includes weathercocking).
export function windDrift(R, mph) {
  if (!R.table || !R.table.length) return [];
  const P0 = arrowParams(R, 'current');
  const xs = R.table.map((r) => r.yd * YD_M);
  const init = { theta: R.thZero, speed: P0.u0 };
  const a = flyProfile({ ...P0, wind: [0, 0, 0] }, init, xs);
  const b = flyProfile({ ...P0, wind: [0, mph * MPH, 0] }, init, xs);
  return xs.map((x, i) => (a[i] && b[i] ? (b[i].y - a[i].y) / IN_M : null));
}
