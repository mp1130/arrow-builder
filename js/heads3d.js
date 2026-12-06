// Arrow Lab 3D broadheads and points. Builds each head from its real product dimensions and
// style (tip, blade outline, vents, bleeders, blades over the shaft, mechanical open or closed).
// Coordinates: x along the arrow (inches from the nock groove), the head starts at x = L.
import * as THREE from 'three';
import { noseProfile, bladeGeom, ferruleRadius, tipStartOf } from './flow.js';

const BLADE = {
  steel: { color: 0xdadee3, metalness: 1.0, roughness: 0.15 },
  black: { color: 0x2a2c30, metalness: 0.55, roughness: 0.36 },
};
const FERRULE = {
  steel: { color: 0xb9c0c8, metalness: 1.0, roughness: 0.2 },
  alu: { color: 0x8c95a0, metalness: 0.85, roughness: 0.32 },
  ti: { color: 0x878b95, metalness: 0.9, roughness: 0.28 },
  black: { color: 0x1d1f23, metalness: 0.6, roughness: 0.4 },
};

function lathe(points, segs = 48) {
  const g = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), segs);
  g.rotateZ(-Math.PI / 2);
  return g;
}
function shape(pts, holes = []) {
  const sh = new THREE.Shape();
  sh.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
  sh.closePath();
  for (const h of holes) {
    const hp = new THREE.Path();
    hp.moveTo(h[0][0], h[0][1]);
    for (let i = 1; i < h.length; i++) hp.lineTo(h[i][0], h[i][1]);
    hp.closePath();
    sh.holes.push(hp);
  }
  return sh;
}
// Points along a leading edge from a to b with a sideways bulge (+ convex, - concave)
function edge(a, b, bulge, n = 10) {
  const out = [];
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L; // outward normal for an edge running toward the tip
  for (let i = 1; i < n; i++) {
    const t = i / n, s = Math.sin(Math.PI * t) * bulge;
    out.push([a[0] + dx * t + nx * s, a[1] + dy * t + ny * s]);
  }
  return out;
}

// Outline of one fixed blade in its own plane: x from the end of the shaft, y out from the ferrule.
function bladeOutline(pt, bg, kind, rShaft) {
  const coc = pt.tip === 'coc';
  const tx = coc ? pt.len - 0.012 : bg.tipX;
  const b0 = bg.b0;
  if (kind === 'bleed') {
    const hb = bg.hbB, len = Math.max(0.3, bg.bl * 0.42);
    const x0 = pt.bleederFront ? Math.max(b0 + 0.1, tx - len - 0.28) : Math.max(0.05, b0 + 0.04);
    return { pts: [[x0, 0], [x0, hb], [x0 + 0.07, hb], [x0 + len, 0]], lead: [[x0 + 0.07, hb], [x0 + len, 0]] };
  }
  const hb = bg.hb;
  const yi = Math.max(0.004, rShaft - bg.r0 + 0.012);
  switch (pt.shape) {
    case 'convex': {
      const a = [b0 + 0.1, hb], lead = [a, ...edge(a, [tx, 0], hb * 0.16), [tx, 0]];
      return { pts: [[b0, 0], [b0, hb], ...lead], lead };
    }
    case 'curved': {
      const a = [b0 + 0.1, hb], lead = [a, ...edge(a, [tx, 0], -hb * 0.14), [tx, 0]];
      return { pts: [[b0, 0], [b0, hb], ...lead], lead };
    }
    case 'long': {
      const a = [b0 + 0.05, hb * 0.94], m = [b0 + (tx - b0) * 0.6, hb * 0.84];
      const lead = [a, m, ...edge(m, [tx, 0], hb * 0.05, 5), [tx, 0]];
      return { pts: [[b0, 0], [b0, hb * 0.9], ...lead], lead };
    }
    case 'over': {
      const a = [b0 + 0.16, hb], lead = [a, [tx, 0]];
      return { pts: [[0.0, 0], [0.0, yi], [b0, yi], [b0, hb], ...lead], lead };
    }
    case 'overswept': {
      const a = [b0 + 0.36, hb], lead = [a, ...edge(a, [tx, 0], -hb * 0.12, 6), [tx, 0]];
      return { pts: [[0.0, 0], [0.0, yi], [b0 + 0.1, yi], [b0, hb * 0.9], ...lead], lead };
    }
    default: {
      const a = [b0 + 0.12, hb], lead = [a, [tx, 0]];
      return { pts: [[b0, 0], [b0, hb], ...lead], lead };
    }
  }
}

// A thin polished strip along the leading edge on one side: the single bevel grind
function bevelStrip(lead, w) {
  const outer = lead, inner = [];
  for (let i = 0; i < lead.length; i++) {
    const a = lead[Math.max(0, i - 1)], b = lead[Math.min(lead.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    inner.push([lead[i][0] + (-dy / L) * w * -1, lead[i][1] + (dx / L) * w * -1]);
  }
  return [...outer, ...inner.reverse()];
}

// Twist a blade around the arrow axis so it follows a helix (Muzzy Trocar style helix blades)
function twist(g, xc, deg, rMid) {
  const k = Math.tan((deg * Math.PI) / 180) / Math.max(0.15, rMid);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = (x - xc) * k, c = Math.cos(a), s = Math.sin(a);
    p.setXYZ(i, x, y * c - z * s, y * s + z * c);
  }
  g.computeVertexNormals();
}

export function buildHead(ctx) {
  const { R, st, open, add } = ctx;
  const L = R.L, pt = R.pt, r = R.sh.od / 2;
  const prof = noseProfile(R, st);
  const steel = new THREE.MeshStandardMaterial({ ...BLADE.steel });

  // Field points, blunts and judos are round
  if (pt.cat === 'field' || pt.cat === 'blunt' || pt.cat === 'judo') {
    const g = lathe(prof.map(([x, rr]) => [rr, x - L]), 48);
    g.translate(L, 0, 0);
    const m = pt.cat === 'blunt' ? new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.85 }) : new THREE.MeshStandardMaterial({ ...FERRULE.steel });
    add(g, m, L + 0.3);
    if (pt.cat === 'judo') {
      const rf = Math.max(r, 0.15), span = (+st.front.cut || pt.cut || 1) / 2;
      for (let i = 0; i < 4; i++) {
        const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(L + 0.75, rf * 0.8, 0), new THREE.Vector3(L + 0.55, span * 0.64, 0), new THREE.Vector3(L + 0.25, span * 0.92, 0), new THREE.Vector3(L + 0.05, span, 0)]);
        const m2 = add(new THREE.TubeGeometry(curve, 20, 0.018, 6, false), steel.clone(), L + 0.4);
        m2.rotation.x = (i * Math.PI) / 2;
      }
    }
    return;
  }

  const rf = ferruleRadius(R);
  const len = pt.len, ts = tipStartOf(pt);
  const finish = BLADE[pt.finish] || BLADE.steel;
  const ferFin = pt.onePiece ? finish : FERRULE[pt.ferrule] || FERRULE.steel;
  const bodyMat = new THREE.MeshStandardMaterial({ ...ferFin });
  const bladeMat = new THREE.MeshStandardMaterial({ ...finish, side: THREE.DoubleSide });

  // Ferrule / body
  const ferProf = prof.filter(([x]) => x <= L + (pt.tip === 'coc' ? len : ts) + 1e-6).map(([x, rr]) => [rr, x - L]);
  if (pt.tip !== 'coc') ferProf.push([0.0015, ts + 0.002]);
  const fer = lathe(ferProf, 48);
  fer.translate(L, 0, 0);
  add(fer, bodyMat, L + len / 2);

  // Tip
  const tipLen = len - ts;
  if (pt.tip !== 'coc' && tipLen > 0.03) {
    let g;
    if (pt.tip === 'hypo') g = new THREE.ConeGeometry(rf * 0.58, tipLen, 28, 1);
    else if (pt.tip === 'tanto') { g = new THREE.ConeGeometry(rf * 0.7, tipLen, 4, 1); g.scale(1, 1, 0.42); }
    else {
      const facets = pt.tip === 'chisel4' ? 4 : 3;
      const rad = pt.tip === 'trocar' ? rf * 0.74 : rf * 0.62;
      g = new THREE.ConeGeometry(rad, tipLen, facets, 1);
    }
    g.rotateZ(-Math.PI / 2);
    const n = Math.max(2, pt.blades || 3);
    g.rotateX(Math.PI / 2 + Math.PI / n);
    g.translate(L + ts + tipLen / 2, 0, 0);
    add(g, new THREE.MeshStandardMaterial({ ...FERRULE.steel, roughness: 0.14 }), L + len);
  }

  const thick = Math.max(0.022, Math.min(0.08, pt.thick || 0.035));
  const placeBlade = (pts, angle, opts = {}) => {
    const g = new THREE.ExtrudeGeometry(shape(pts, opts.holes || []), { depth: opts.depth || thick, bevelEnabled: false, curveSegments: 4 });
    g.translate(L, opts.r0, -(opts.depth || thick) / 2 + (opts.zOff || 0));
    if (opts.helix) twist(g, L + (opts.xc || 0.6), opts.helix, opts.r0 + 0.2);
    const m = add(g, opts.mat || bladeMat.clone(), L + len / 2);
    m.rotation.x = angle;
    return m;
  };

  // Fixed blades
  const bg = bladeGeom(R, st);
  if (pt.cat === 'fixed' && bg) {
    const hand = pt.rot === 'left' ? -1 : 1;
    for (let k = 0; k < bg.n; k++) {
      const bleed = bg.nBleed && k % 2 === 1;
      const o = bladeOutline(pt, bg, bleed ? 'bleed' : 'main', r);
      const hb = bleed ? bg.hbB : bg.hb;
      const xs = o.pts.map((q) => q[0]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs);
      const holes = [];
      if (!bleed && pt.vents && hb > 0.22 && x1 - x0 > 0.7 && !String(pt.shape).startsWith('over')) {
        const vx = Math.max(x0, bg.b0) + 0.12;
        holes.push([[vx, hb * 0.2], [vx, hb * 0.6], [vx + (x1 - vx) * 0.34, hb * 0.2]]);
      }
      const angle = (k * 2 * Math.PI) / bg.n + Math.PI / 2;
      const helix = pt.helix ? hand * pt.helix : 0;
      placeBlade(o.pts, angle, { r0: bg.r0, holes, helix, xc: (x0 + x1) / 2 });
      // single bevel: polished grind on one side of the cutting edge
      if (!bleed && pt.bevel) {
        const side = (st.front.bevel || pt.bevel) === 'left' ? -1 : 1;
        const strip = bevelStrip(o.lead, Math.min(0.09, hb * 0.28));
        placeBlade(strip, angle, { r0: bg.r0, depth: thick * 0.35, zOff: side * (thick * 0.5 + thick * 0.17), mat: new THREE.MeshStandardMaterial({ color: 0xf4f6f8, metalness: 1, roughness: 0.06, side: THREE.DoubleSide }) });
      }
    }
    // hybrid: two folded or open mechanical blades between the fixed ones
    if (pt.hybrid) {
      const mc = (pt.mechCut || 1.75) / 2;
      for (let i = 0; i < 2; i++) {
        const pts = open ? [[0.4, 0], [0.56, 0.06], [0.2, mc - rf * 0.55], [0.11, mc - rf * 0.55 - 0.05]] : [[0.36, 0], [1.08, 0.055], [1.08, 0.0]];
        placeBlade(pts, i * Math.PI, { r0: rf * 0.55, depth: 0.03 });
      }
    }
    return;
  }

  // Mechanical heads: 2 or 3 blades, folded in flight, open on impact (Open blades toggle)
  if (pt.cat === 'mech') {
    const n = pt.blades || 2;
    const mc = (+st.front.cut || pt.cut) / 2;
    const bl = pt.bladeLen || 1.2;
    const r0 = rf * 0.55;
    const expose = Math.max(0.03, (pt.flightDia || 0.45) / 2 - rf);
    for (let k = 0; k < n; k++) {
      const angle = (k * 2 * Math.PI) / n + Math.PI / 2;
      let pts;
      if (open) {
        pts = pt.deploy === 'rear'
          ? [[len * 0.46, 0], [len * 0.46 + 0.16, 0.05], [0.12, mc - r0], [0.03, mc - r0 - 0.06]]
          : [[len * 0.36, 0], [len * 0.36 + 0.14, 0.06], [-0.02, mc - r0], [-0.1, mc - r0 - 0.05]];
      } else {
        pts = pt.deploy === 'rear'
          ? [[0.22, 0], [0.22 + bl * 0.82, expose + r0 * 0.4], [0.26 + bl * 0.86, 0.02], [0.24, 0.0]]
          : [[0.16, 0.0], [0.2, expose + r0 * 0.5], [0.2 + bl * 0.55, expose * 0.6 + r0 * 0.3], [0.2 + bl * 0.8, 0.0]];
      }
      placeBlade(pts, angle, { r0, depth: Math.max(0.026, thick) });
    }
    if (!open && pt.collar) {
      const band = new THREE.TorusGeometry(rf * 1.02, pt.collar === 'snap' ? 0.03 : 0.014, 8, 32);
      band.rotateY(Math.PI / 2);
      band.translate(L + (pt.collar === 'snap' ? 0.12 : 0.3 + bl * 0.55), 0, 0);
      add(band, new THREE.MeshStandardMaterial({ color: pt.collar === 'snap' ? 0x2f6fd6 : 0x111111, roughness: 0.6 }), L + 0.5);
    }
  }
}
