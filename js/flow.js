// Arrow Lab airflow model. Built from the same geometry as the 3D model, in the arrow's frame
// (arrow fixed, air moving from the point toward the nock). Units: inches, speeds as a
// fraction of flight speed. Pieces:
//  1. Potential flow around the body: a line of sources along the nose, sized from how
//     fast the cross-section grows (slender body theory). Gives the stagnation point at
//     the tip and the speed-up around the shoulder.
//  2. Crossflow when the air meets the arrow off-angle: 2D flow around the local circle.
//  3. Turbulent boundary layer on the shaft (thickness from the flat plate law), which
//     the fletching partly sits in, and a widening wake behind the nock.
//  4. Each vane and broadhead blade as a lifting line with a horseshoe vortex: bound
//     vortex on the surface, tip vortex trailing back in a helix as the arrow spins.
//     Strength comes from the angle the air meets that surface (fletch angle, spin, yaw).
import { VANE_PROFILES } from './physics.js';

const DEG = Math.PI / 180;
const FOUR_PI = 4 * Math.PI;
const CORE2 = 0.045 * 0.045;

export function profileHeight(name, s) {
  const p = VANE_PROFILES[name] || VANE_PROFILES.shield;
  if (s < 0 || s > 1) return 0;
  if (s <= p[1][0]) return p[1][0] > 0 ? (p[1][1] * s) / p[1][0] : p[1][1];
  for (let i = 2; i < p.length; i++) {
    if (p[i][0] >= s) {
      const a = p[i - 1], b = p[i];
      const t = (s - a[0]) / (b[0] - a[0] || 1);
      return a[1] + t * (b[1] - a[1]);
    }
  }
  return 0;
}

// Outline of the point or broadhead body (x from the end of the shaft to the tip, radius).
export function noseProfile(R, st) {
  const L = R.L, r = R.sh.od / 2, pt = R.pt;
  const out = [];
  if (pt.cat === 'field') {
    const len = pt.len, sh = pt.id === 'target' ? 0.22 : Math.min(0.35, len * 0.4);
    out.push([L, r * 0.98], [L + 0.02, r], [L + sh, r]);
    for (let i = 1; i <= 18; i++) {
      const t = i / 18;
      out.push([L + sh + (len - sh) * t, Math.max(0.0015, r * Math.sqrt(Math.max(0, 1 - Math.pow(t, 1.5))))]);
    }
  } else if (pt.cat === 'blunt') {
    const br = Math.max(r * 1.1, (+st.front.cut || 0.5) / 2);
    out.push([L, r], [L + 0.18, br], [L + 0.78, br], [L + 0.85, br * 0.85], [L + 0.86, 0.0015]);
  } else if (pt.cat === 'judo') {
    const rf = Math.max(r, 0.15);
    out.push([L, r], [L + 0.15, rf], [L + 0.7, rf], [L + 0.95, rf * 0.6], [L + 1.05, 0.0015]);
  } else {
    // Ferrule body of a broadhead. One piece cut on contact heads taper along the blades to the tip,
    // the others carry a round ferrule into a chisel, trocar or conical tip.
    const rf = ferruleRadius(R), len = pt.len, tipStart = tipStartOf(pt);
    if (pt.tip === 'coc') {
      const b0 = Math.max(0.06, pt.b0 != null ? pt.b0 : 0.3);
      out.push([L, r * 0.98], [L + 0.04, rf]);
      if (b0 > 0.12) out.push([L + b0 * 0.8, rf]);
      for (let i = 1; i <= 10; i++) {
        const t = i / 10;
        out.push([L + b0 + (len - b0) * t, Math.max(0.0015, rf * 0.92 * (1 - Math.pow(t, 0.85)))]);
      }
    } else {
      out.push([L, r * 0.98], [L + 0.05, rf], [L + Math.max(0.1, tipStart * 0.35), rf], [L + Math.max(0.14, tipStart * 0.4), rf * 0.94], [L + Math.max(0.2, tipStart * 0.75), rf * 0.74], [L + tipStart, rf * 0.58], [L + len, 0.0015]);
    }
  }
  return out;
}
export function ferruleRadius(R) { return Math.max(R.sh.od / 2, (R.pt.ferDia || 0.3) / 2); }
const TIP_START = { coc: 0.98, chisel: 0.78, chisel4: 0.76, trocar: 0.66, tanto: 0.82, hypo: 0.7, trophy: 0.74, bullet: 0.6 };
export function tipStartOf(pt) {
  return pt.len * (TIP_START[pt.tip] || 0.8);
}
export function bladeGeom(R, st) {
  const pt = R.pt;
  if (pt.cat !== 'fixed') return null;
  const rf = ferruleRadius(R);
  const cut = +st.front.cut || pt.cut || 1;
  const r0 = rf * 0.55;
  const hb = Math.max(0.08, cut / 2 - r0);
  const hbB = pt.bleeder ? Math.max(0.05, pt.bleeder / 2 - r0) : hb;
  const b0 = pt.b0 != null ? pt.b0 : 0.3;
  const bl = Math.max(0.4, Math.min(pt.bladeLen || 1.1, pt.len - b0 - 0.05));
  return { n: pt.blades, nBleed: pt.bleeder ? 2 : 0, rf, r0, hb, hbB, b0, bl, cut, tipX: Math.min(pt.len, b0 + bl + 0.05) };
}

export class FlowField {
  constructor(R, st) {
    this.R = R; this.st = st;
    const L = R.L, r = R.sh.od / 2;
    this.L = L; this.r = r; this.x0 = R.B.x0;
    this.nose = noseProfile(R, st);
    this.tip = this.nose[this.nose.length - 1][0];
    this.tail = -0.22;
    this.bumps = [];
    const P = (k) => R.parts.find((p) => p.key === k);
    const ins = P('insert');
    if (ins && ins.kind === 'outsert') this.bumps.push([L - 0.55, L, r * 1.12]);
    if (P('collar')) this.bumps.push([L - 0.22, L, r * 1.15]);
    const ft = P('footer');
    if (ft) this.bumps.push([L - (ft.len || 2), L, r * 1.11]);
    // Line sources along the nose and fittings
    const xa = Math.min(L - 0.6, ...this.bumps.map((b) => b[0] - 0.1));
    const M = 72;
    this.src = new Float64Array(M * 2);
    let qt = 0, qx = 0;
    for (let i = 0; i < M; i++) {
      const a = xa + ((this.tip - xa) * i) / M, b = xa + ((this.tip - xa) * (i + 1)) / M;
      const Q = Math.PI * (this.rb(a) ** 2 - this.rb(b) ** 2);
      this.src[2 * i] = (a + b) / 2; this.src[2 * i + 1] = Q;
      qt += Q; qx += Q * ((a + b) / 2);
    }
    this.M = M; this.qTot = qt; this.qX = qt ? qx / qt : L;
    // Boundary layer
    const Ureal = R.v0 * 12; // in/s
    const nuIn = (R.air ? R.air.nu : 1.5e-5) / 0.00064516;
    this.Ure = Ureal / nuIn;
    this.deltaTail = this.delta(this.tip - this.tail);
    this.wb0 = r + 0.35 * this.deltaTail;
    // Fletching
    const fl = st.fletch;
    this.vn = +fl.count || 3;
    this.vd = +fl.dist; this.vl = +fl.len; this.vh = +fl.h;
    this.vprof = fl.profile || 'shield';
    this.vmat = fl.mat || 'vane';
    // Right helical spins the arrow clockwise seen from behind (positive roll here), left the other way.
    this.hand = fl.hand === 'left' ? -1 : 1;
    this.hel = this.hand * (+fl.helical || 0) * DEG;
    this.off = this.hand * (+fl.offset || 0) * DEG;
    this.deltaF = this.hel + this.off;
    if (this.vmat === 'feather' && !fl.helical) this.deltaF += this.hand * 1 * DEG;
    if (this.vmat === 'spin') this.deltaF = this.hand * Math.max(Math.abs(this.deltaF), 6 * DEG);
    this.pEq = R.spin ? this.hand * R.spin.k * 0.0254 : 0; // radians of roll per inch of travel
    this.rc = r + 0.55 * this.vh;
    this.blades = bladeGeom(R, st);
    this.alpha = 0; this.phase = 'steady'; this.roll = 0;
    this.vaneG = new Float64Array(8); this.bladeG = new Float64Array(8);
    this.segs = new Float64Array(0); this.nSeg = 0;
    this.update();
  }

  get p() { return this.phase === 'steady' ? this.pEq : 0; }

  delta(s) { s = Math.max(0.05, s); return 0.37 * s * Math.pow(this.Ure * s, -0.2); }

  rb(x) {
    if (x > this.tip || x < this.tail) return 0;
    if (x >= this.L) {
      const n = this.nose;
      for (let i = 1; i < n.length; i++) {
        if (n[i][0] >= x) { const a = n[i - 1], b = n[i]; const t = (x - a[0]) / (b[0] - a[0] || 1); return a[1] + t * (b[1] - a[1]); }
      }
      return 0;
    }
    let r = x < this.x0 ? this.r * 0.98 : this.r;
    for (const b of this.bumps) if (x >= b[0] && x <= b[1]) r = Math.max(r, b[2]);
    return r;
  }

  vaneAngle(k, x) {
    const base = Math.PI / 2 + (k * 2 * Math.PI) / this.vn + this.roll;
    const s = x - this.vd - this.vl / 2;
    return base + (s * Math.tan(this.hel)) / this.r + (s * Math.tan(this.off)) / (this.r + this.vh / 2);
  }
  bladeAngle(k) { return Math.PI / 2 + (k * 2 * Math.PI) / this.blades.n + this.roll; }

  crossflowAt(y, z, a, out) {
    const W = Math.sin(this.alpha);
    const r2 = y * y + z * z;
    if (a > 0 && r2 > a * a * 0.25) {
      const a2 = a * a, r4 = r2 * r2;
      out[0] = W * (1 - (a2 * (y * y - z * z)) / r4);
      out[1] = W * ((-2 * a2 * y * z) / r4);
    } else { out[0] = W; out[1] = 0; }
  }

  // Rebuild vortex lines for the current yaw, spin phase and roll angle.
  update() {
    const segs = [];
    const add = (a, b, G) => segs.push(a[0], a[1], a[2], b[0], b[1], b[2], G);
    const tmp = [0, 0];
    const p = this.p;
    const helix = (xq, rt, phi, G) => {
      const ds = [0, 0.8, 2, 4, 7, 12, 20, 34, 60];
      let prev = [xq, rt * Math.cos(phi), rt * Math.sin(phi)];
      for (let i = 1; i < ds.length; i++) {
        const d = ds[i], ph = phi - p * d;
        const cur = [xq - d, rt * Math.cos(ph), rt * Math.sin(ph)];
        add(prev, cur, G);
        prev = cur;
      }
    };
    // vanes
    const xq = this.vd + 0.72 * this.vl;
    const rm = this.r + 0.5 * this.vh, rt = this.r + this.vh;
    const sMid = this.tip - xq;
    const fbl = Math.min(1, Math.pow((0.5 * this.vh) / this.delta(sMid), 1 / 7));
    const matK = this.vmat === 'feather' ? 1.15 : this.vmat === 'spin' ? 0.9 : 1;
    for (let k = 0; k < this.vn; k++) {
      const phi = this.vaneAngle(k, xq);
      this.crossflowAt(rm * Math.cos(phi), rm * Math.sin(phi), this.r, tmp);
      const vn = -tmp[0] * Math.sin(phi) + tmp[1] * Math.cos(phi);
      const beta = this.deltaF - p * this.rc + vn;
      const G = 1.31 * this.vh * beta * fbl * matK;
      this.vaneG[k] = G;
      const A = [xq, 0, 0], B = [xq, rt * Math.cos(phi), rt * Math.sin(phi)];
      add([xq - 60, 0, 0], A, -G);
      add(A, B, -G);
      helix(xq, rt, phi, -G);
    }
    // broadhead blades
    if (this.blades) {
      const bg = this.blades;
      const xb = this.L + bg.b0 + 0.3 * bg.bl;
      for (let k = 0; k < bg.n; k++) {
        const bleed = bg.nBleed && k % 2 === 1;
        const hbk = bleed ? bg.hbB : bg.hb;
        const rmb = bg.r0 + 0.5 * hbk, rtb = bg.r0 + hbk;
        const phi = this.bladeAngle(k);
        this.crossflowAt(rmb * Math.cos(phi), rmb * Math.sin(phi), bg.rf, tmp);
        const vn = -tmp[0] * Math.sin(phi) + tmp[1] * Math.cos(phi);
        const beta = vn - p * rmb;
        const G = 1.31 * hbk * beta * 0.6;
        this.bladeG[k] = G;
        const A = [xb, 0, 0], B = [xb, rtb * Math.cos(phi), rtb * Math.sin(phi)];
        add([xb - 60, 0, 0], A, -G);
        add(A, B, -G);
        helix(xb, rtb, phi, -G);
      }
    }
    this.segs = Float64Array.from(segs);
    this.nSeg = segs.length / 7;
    this.vortexXMax = Math.max(xq, this.blades ? this.L + 2 : xq) + 3;
    let gmax = 0;
    for (let k = 0; k < this.vn; k++) gmax = Math.max(gmax, Math.abs(this.vaneG[k]));
    if (this.blades) for (let k = 0; k < this.blades.n; k++) gmax = Math.max(gmax, Math.abs(this.bladeG[k]));
    this.vortexOn = gmax > 1e-5;
  }

  // Velocity at a point. out: [vx, vy, vz, cp, slow] where slow = 1 in free air, lower in the boundary layer and wake.
  vel(x, y, z, out) {
    const ca = Math.cos(this.alpha);
    let vx = -ca, vy = 0, vz = 0;
    const r2 = y * y + z * z;
    // sources
    if (Math.abs(x - this.qX) < 5) {
      const s = this.src;
      for (let i = 0; i < this.M; i++) {
        const dx = x - s[2 * i];
        const d2 = dx * dx + r2 + 1e-7;
        const k = s[2 * i + 1] / (FOUR_PI * d2 * Math.sqrt(d2));
        vx += k * dx; vy += k * y; vz += k * z;
      }
    } else {
      const dx = x - this.qX;
      const d2 = dx * dx + r2;
      const k = this.qTot / (FOUR_PI * d2 * Math.sqrt(d2));
      vx += k * dx; vy += k * y; vz += k * z;
    }
    // crossflow around the local section
    const a = this.rb(x);
    if (this.alpha) {
      const W = Math.sin(this.alpha);
      if (a > 0 && r2 > 1e-8) {
        const a2 = a * a, r4 = r2 * r2;
        vy += W * (1 - (a2 * (y * y - z * z)) / r4);
        vz += W * ((-2 * a2 * y * z) / r4);
      } else vy += W;
    }
    // vortices
    if (this.vortexOn && x < this.vortexXMax && r2 < 16) {
      const S = this.segs;
      for (let i = 0; i < this.nSeg; i++) {
        const o = i * 7;
        const ax = S[o], ay = S[o + 1], az = S[o + 2], bx = S[o + 3], by = S[o + 4], bz = S[o + 5], G = S[o + 6];
        const r1x = x - ax, r1y = y - ay, r1z = z - az;
        const r2x = x - bx, r2y = y - by, r2z = z - bz;
        const cx = r1y * r2z - r1z * r2y, cy = r1z * r2x - r1x * r2z, cz = r1x * r2y - r1y * r2x;
        const r0x = bx - ax, r0y = by - ay, r0z = bz - az;
        const den = cx * cx + cy * cy + cz * cz + CORE2 * (r0x * r0x + r0y * r0y + r0z * r0z);
        if (den < 1e-12) continue;
        const r1 = Math.sqrt(r1x * r1x + r1y * r1y + r1z * r1z) || 1e-9;
        const r2n = Math.sqrt(r2x * r2x + r2y * r2y + r2z * r2z) || 1e-9;
        const dot = r0x * (r1x / r1 - r2x / r2n) + r0y * (r1y / r1 - r2y / r2n) + r0z * (r1z / r1 - r2z / r2n);
        const k = (G * dot) / (FOUR_PI * den);
        vx += k * cx; vy += k * cy; vz += k * cz;
      }
    }
    const cp = 1 - (vx * vx + vy * vy + vz * vz);
    // viscous layer: boundary layer on the body, wake behind the nock
    let f = 1;
    const rho = Math.sqrt(r2);
    let swirlR = 0;
    if (x >= this.tail && x <= this.tip && a > 0) {
      const n = rho - a;
      const d = this.delta(this.tip - x);
      if (n < d) f = Math.max(0.06, Math.pow(Math.max(n, 0) / d, 1 / 7));
      swirlR = a;
    } else if (x < this.tail) {
      const b2 = this.wb0 * this.wb0 + 0.03 * (this.tail - x);
      const A = (0.55 * this.wb0 * this.wb0) / b2;
      f = 1 - A * Math.exp(-r2 / b2);
      swirlR = this.r;
    }
    vx *= f; vy *= f; vz *= f;
    // the spinning shaft drags the slow air around with it
    const p = this.p;
    if (p && f < 1 && rho > 1e-6) {
      const vt = p * swirlR * (1 - f);
      vy += (-z / rho) * vt; vz += (y / rho) * vt;
    }
    out[0] = vx; out[1] = vy; out[2] = vz; out[3] = cp; out[4] = f;
    return out;
  }

  // Keep a particle out of solid parts. prev and cur are [x, y, z] arrays; cur is edited in place.
  collide(prev, cur) {
    let x = cur[0], y = cur[1], z = cur[2];
    let rho = Math.hypot(y, z);
    const a = this.rb(x);
    if (a > 0 && rho < a + 0.004) {
      if (rho < 1e-6) { y = a + 0.004; z = 0; }
      else { const s = (a + 0.004) / rho; y *= s; z *= s; }
      rho = a + 0.004;
    }
    // vanes
    if (x >= this.vd && x <= this.vd + this.vl && rho > this.r && rho < this.r + this.vh) {
      const h = this.vh * profileHeight(this.vprof, (x - this.vd) / this.vl);
      if (rho < this.r + h) {
        const th = Math.atan2(z, y), th0 = Math.atan2(prev[2], prev[1]);
        for (let k = 0; k < this.vn; k++) {
          const ph = this.vaneAngle(k, x);
          const d1 = wrap(th - ph), d0 = wrap(th0 - ph);
          if (Math.abs(d1) < 0.6 && Math.abs(d0) < 0.6 && Math.sign(d1) !== Math.sign(d0)) {
            const nt = ph + Math.sign(d0 || 1) * (0.02 / rho);
            y = rho * Math.cos(nt); z = rho * Math.sin(nt);
            break;
          }
        }
      }
    }
    // broadhead blades
    const bg = this.blades;
    if (bg && x >= this.L + bg.b0 && x <= this.L + bg.tipX && rho > bg.r0 && rho < bg.r0 + bg.hb) {
      const s = (x - this.L - bg.b0) / (bg.tipX - bg.b0);
      const h = s < 0.1 ? bg.hb : bg.hb * (1 - (s - 0.1) / 0.9);
      if (rho < bg.r0 + h) {
        const th = Math.atan2(z, y), th0 = Math.atan2(prev[2], prev[1]);
        for (let k = 0; k < bg.n; k++) {
          const ph = this.bladeAngle(k);
          const d1 = wrap(th - ph), d0 = wrap(th0 - ph);
          if (Math.abs(d1) < 0.6 && Math.abs(d0) < 0.6 && Math.sign(d1) !== Math.sign(d0)) {
            const nt = ph + Math.sign(d0 || 1) * (0.02 / rho);
            y = rho * Math.cos(nt); z = rho * Math.sin(nt);
            break;
          }
        }
      }
    }
    cur[0] = x; cur[1] = y; cur[2] = z;
  }

  // Side forces on each vane and blade (relative units) for the force arrows.
  forces() {
    const out = [];
    const xq = this.vd + 0.72 * this.vl, rm = this.r + 0.6 * this.vh;
    for (let k = 0; k < this.vn; k++) {
      const phi = this.vaneAngle(k, xq);
      out.push({ kind: 'vane', x: xq, phi, r: rm, F: this.vaneG[k] * this.vh });
    }
    if (this.blades) {
      const bg = this.blades;
      const xb = this.L + bg.b0 + 0.3 * bg.bl;
      for (let k = 0; k < bg.n; k++) { const hbk = bg.nBleed && k % 2 === 1 ? bg.hbB : bg.hb; out.push({ kind: 'blade', x: xb, phi: this.bladeAngle(k), r: bg.r0 + 0.6 * hbk, F: this.bladeG[k] * hbk }); }
    }
    return out;
  }
}

function wrap(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}
