// Arrow Lab 3D viewer. Draws the arrow at true size from the selected parts and runs the
// airflow model (flow.js) around that exact geometry: streaks follow the computed air
// velocity, colored by pressure, with boundary layer, wake, vane and broadhead vortices.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VANE_PROFILES, GR_G } from './physics.js';
import { VANES } from './data.js';
import { FlowField } from './flow.js';
import { buildHead } from './heads3d.js';

const METALS = {
  alu: { color: 0xc9ced6, metalness: 0.9, roughness: 0.28 },
  brass: { color: 0xd4a545, metalness: 1.0, roughness: 0.25 },
  steel: { color: 0xa3aab3, metalness: 1.0, roughness: 0.2 },
  ti: { color: 0x8f98a6, metalness: 0.9, roughness: 0.35 },
  carbon: { color: 0x22252b, metalness: 0.3, roughness: 0.4 },
  plastic: { color: 0x333333, metalness: 0.0, roughness: 0.6 },
  dark: { color: 0x3a3f47, metalness: 0.8, roughness: 0.35 },
};

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
const TEX = {
  carbon: () => canvasTex(64, 64, (g) => {
    g.fillStyle = '#16181c'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const odd = (i + j) % 2;
      const grd = g.createLinearGradient(i * 8, j * 8, i * 8 + 8, j * 8 + 8);
      grd.addColorStop(0, odd ? '#202329' : '#121418'); grd.addColorStop(1, odd ? '#2b2f36' : '#1a1d22');
      g.fillStyle = grd; g.fillRect(i * 8, j * 8, 8, 8);
    }
  }),
  brushed: (base) => canvasTex(16, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 4 + Math.random() * 30); }
  }),
  camo: () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#5b5a3e'; g.fillRect(0, 0, w, h);
    const cols = ['#3d3a2a', '#7a7452', '#2c2a20', '#8b8461', '#4a4a33'];
    for (let i = 0; i < 90; i++) {
      g.fillStyle = cols[i % cols.length]; g.beginPath();
      const x = Math.random() * w, y = Math.random() * h;
      g.ellipse(x, y, 8 + Math.random() * 22, 4 + Math.random() * 10, Math.random() * 3, 0, 7); g.fill();
    }
  }),
  wood: (dark) => canvasTex(64, 512, (g, w, h) => {
    g.fillStyle = dark ? '#5a3b22' : '#b98a5a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = dark ? `rgba(30,18,8,${0.2 + Math.random() * 0.3})` : `rgba(110,70,35,${0.15 + Math.random() * 0.3})`;
      g.lineWidth = 0.6 + Math.random() * 1.5; g.beginPath();
      const x = Math.random() * w; g.moveTo(x, 0);
      for (let y = 0; y <= h; y += 32) g.lineTo(x + Math.sin(y * 0.02 + i) * 3, y);
      g.stroke();
    }
  }),
  wrap: (color) => canvasTex(256, 32, (g) => {
    g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, 256, 32);
    g.fillStyle = color; for (let i = 0; i < 256; i += 32) g.fillRect(i, 0, 14, 32);
    g.fillStyle = '#111'; g.fillRect(0, 0, 6, 32);
  }),
  feather: (color) => canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    for (let x = -h; x < w; x += 3) {
      g.strokeStyle = `rgba(0,0,0,${0.08 + Math.random() * 0.08})`; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h * 0.7, h); g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, 0, w, 4);
  }, false),
};

function escHtml(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function getVaneName(st) {
  const v = VANES.find((q) => q.id === st.fletch.vaneId);
  return v ? v.label : 'vanes';
}

function rulerTexture(lenIn) {
  const c = document.createElement('canvas');
  c.width = Math.min(4096, Math.ceil(lenIn * 48)); c.height = 64;
  const s = c.width / lenIn;
  const g = c.getContext('2d');
  g.fillStyle = '#1b2029'; g.fillRect(0, 0, c.width, 64);
  g.strokeStyle = '#8a94a6'; g.fillStyle = '#c9d1dd'; g.font = '22px system-ui, sans-serif'; g.textAlign = 'center';
  for (let i = 0; i <= lenIn * 4; i++) {
    const x = (i / 4) * s, hh = i % 4 === 0 ? 26 : i % 2 === 0 ? 16 : 9;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, hh); g.lineWidth = i % 4 === 0 ? 2 : 1; g.stroke();
    if (i % 8 === 0 && i > 0) g.fillText(String(i / 4), x, 56);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function lathe(points, segs = 48) {
  const g = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), segs);
  g.rotateZ(-Math.PI / 2);
  return g;
}
function cyl(r, len, x, segs = 40, open = false) {
  const g = new THREE.CylinderGeometry(r, r, len, segs, 1, open);
  g.rotateZ(-Math.PI / 2);
  g.translate(x, 0, 0);
  return g;
}

// Pressure around a slender arrow changes only a few percent, so the scale is tight:
// orange = air piling up (higher pressure), blue = air speeding up (lower pressure),
// violet = slow air in the boundary layer and wake.
// out[3] is how far the air is from undisturbed (0 to 1). Undisturbed air is drawn faint so
// the places where the arrow is working on the air stand out.
function flowColor(cp, f, out) {
  let r = 0.62, g = 0.7, b = 0.8, w = 0;
  if (cp > 0) { const t = Math.min(1, cp / 0.04); r += (1.0 - r) * t; g += (0.5 - g) * t; b += (0.12 - b) * t; w = t; }
  else { const t = Math.min(1, -cp / 0.02); r += (0.22 - r) * t; g += (0.62 - g) * t; b += (1.0 - b) * t; w = t; }
  const s = Math.min(1, (1 - f) * 2.4);
  out[0] = r * (1 - s) + 0.74 * s; out[1] = g * (1 - s) + 0.34 * s; out[2] = b * (1 - s) + 1.0 * s;
  out[3] = Math.max(w, s);
}

export class ArrowViewer {
  constructor(el, toolsEl, tipEl) {
    this.el = el; this.toolsEl = toolsEl; this.tipEl = tipEl;
    this.opts = { flow: true, forces: true, flex: false, xray: false, explode: false, labels: true, open: false, alphaDeg: 0, phase: 'steady', slow: 1, focus: 'all', style: 'sheet' };
    this.ok = true;
    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    } catch (e) {
      this.ok = false;
      el.innerHTML = '<div class="no3d">3D needs WebGL, which this browser has turned off. Everything else still works.</div>';
      return;
    }
    const r = this.renderer;
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    el.appendChild(r.domElement);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0e13);
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.005, 800);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.addEventListener('start', () => { this.userMoved = true; });
    this.scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x1a1410, 0.6));
    const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(8, 18, 14); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x9fc4ff, 0.7); rim.position.set(-14, 6, -12); this.scene.add(rim);
    this.root = new THREE.Group(); this.scene.add(this.root);
    this.markers = new THREE.Group(); this.scene.add(this.markers);
    this.flowGroup = new THREE.Group(); this.scene.add(this.flowGroup);
    this.forceGroup = new THREE.Group(); this.scene.add(this.forceGroup);
    this.rulerGroup = new THREE.Group(); this.scene.add(this.rulerGroup);
    this.grid = new THREE.GridHelper(80, 80, 0x232a36, 0x161b22);
    this.grid.position.y = -2.6;
    this.scene.add(this.grid);
    this.labels = document.createElement('div'); this.labels.className = 'lbl-layer'; el.appendChild(this.labels);
    this.leaders = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.leaders.setAttribute('class', 'lbl-leaders'); el.appendChild(this.leaders);
    this.hud = document.createElement('div'); this.hud.className = 'viewer-hud'; el.appendChild(this.hud);
    this.labelList = [];
    this.last = performance.now();
    this.time = 0; this.explodeT = 0;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-9, -9);
    r.domElement.addEventListener('pointermove', (e) => {
      const b = r.domElement.getBoundingClientRect();
      this.pointer.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
      this.pointerPx = [e.clientX - b.left, e.clientY - b.top];
    });
    r.domElement.addEventListener('pointerleave', () => this.pointer.set(-9, -9));
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(el);
    this.buildTools();
    this.resize();
    const loop = () => { this.raf = requestAnimationFrame(loop); this.frame(); };
    loop();
  }

  buildTools() {
    const t = this.toolsEl;
    if (!t) return;
    t.innerHTML = '';
    const toggles = [['flow', 'Airflow'], ['forces', 'Air forces'], ['flex', 'Flex'], ['xray', 'X-ray'], ['explode', 'Explode parts'], ['labels', 'Labels'], ['open', 'Open blades']];
    for (const [k, label] of toggles) {
      const b = document.createElement('button');
      b.className = 'chip' + (this.opts[k] ? ' on' : '');
      b.textContent = label;
      b.dataset.k = k;
      b.onclick = () => {
        this.opts[k] = !this.opts[k]; b.classList.toggle('on', this.opts[k]);
        if (k === 'open' || k === 'xray' || k === 'flex') this.rebuild();
        if (k === 'explode') this.view(this.lastView || 'whole');
      };
      t.appendChild(b);
    }
    const st = document.createElement('label');
    st.className = 'chip slider';
    st.innerHTML = '<select data-k="style"><option value="sheet">Smoke sheet</option><option value="cloud">Smoke all around</option></select>';
    st.querySelector('select').onchange = (e) => { this.opts.style = e.target.value; this.setupFlow(); };
    t.appendChild(st);
    const ph = document.createElement('label');
    ph.className = 'chip slider';
    ph.innerHTML = '<select data-k="phase"><option value="steady">Steady flight</option><option value="launch">Leaving the bow (spinning up)</option></select>';
    ph.querySelector('select').onchange = (e) => { this.opts.phase = e.target.value; this.respawnAll(); };
    t.appendChild(ph);
    const al = document.createElement('label');
    al.className = 'chip slider';
    al.innerHTML = 'Air angle <input data-k="alpha" type="range" min="0" max="12" step="0.5" value="0"><b>0 deg</b>';
    al.querySelector('input').oninput = (e) => { this.opts.alphaDeg = +e.target.value; al.querySelector('b').textContent = `${e.target.value} deg`; };
    t.appendChild(al);
    const sp = document.createElement('label');
    sp.className = 'chip slider';
    sp.innerHTML = 'Air speed <input data-k="slow" type="range" min="0.25" max="3" step="0.25" value="1">';
    sp.querySelector('input').oninput = (e) => { this.opts.slow = +e.target.value; };
    t.appendChild(sp);
    for (const [k, label] of [['whole', 'Whole arrow'], ['front', 'Point / broadhead'], ['rear', 'Fletching'], ['nock', 'Nock and wake'], ['top', 'Top']]) {
      const b = document.createElement('button');
      b.className = 'chip view';
      b.textContent = label;
      b.dataset.view = k;
      b.onclick = () => { this.userMoved = false; this.view(k); };
      t.appendChild(b);
    }
  }

  resize() {
    if (!this.ok) return;
    const w = this.el.clientWidth || 600, h = this.el.clientHeight || 400;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = w + 'px';
    this.renderer.domElement.style.height = h + 'px';
    const was = this.camera.aspect;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.R && Math.abs(was - this.camera.aspect) > 0.15 && !this.userMoved) this.view(this.lastView || 'whole');
  }

  fitDistance(width, height = 6) {
    const t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    return Math.max(width / (2 * t * Math.max(0.3, this.camera.aspect)), height / (2 * t));
  }

  view(k) {
    const L = this.L || 29;
    const c = this.camera, ctl = this.controls;
    const ex = this.opts.explode ? 4.5 : 0;
    const tip = this.flowF ? this.flowF.tip : L + 1;
    const fl = this.st ? this.st.fletch : { dist: 1, len: 2 };
    this.lastView = k;
    if (k === 'whole') {
      const d = this.fitDistance(L + 5 + ex, 5);
      ctl.target.set(L / 2 + 0.6 + ex / 2, -0.3, 0);
      c.position.set(L / 2 + ex / 2 - d * 0.05, d * 0.2, d * 0.98);
      this.setFocus('all');
    } else if (k === 'front') {
      const w = (tip - L) + 2.2 + ex;
      const d = this.fitDistance(w, 2.2);
      ctl.target.set(L + (tip - L) / 2 + ex / 2, 0, 0);
      c.position.set(L + (tip - L) / 2 + ex / 2 - d * 0.35, d * 0.32, d * 0.88);
      this.setFocus('front');
    } else if (k === 'rear') {
      const cx = +fl.dist + +fl.len / 2;
      const d = this.fitDistance(+fl.len + 3.5 + ex * 0.6, 2.4);
      ctl.target.set(cx - ex * 0.3, 0, 0);
      c.position.set(cx - ex * 0.3 + d * 0.45, d * 0.35, d * 0.85);
      this.setFocus('fletch');
    } else if (k === 'nock') {
      const d = this.fitDistance(9, 2.4);
      ctl.target.set(-2.5, 0, 0);
      c.position.set(-2.5 - d * 0.2, d * 0.35, d * 0.9);
      this.setFocus('wake');
    } else if (k === 'top') {
      const d = this.fitDistance(L + 5, 5);
      ctl.target.set(L / 2 + 0.6, 0, 0);
      c.position.set(L / 2 + 0.6, d, 0.01);
      this.setFocus('all');
    }
    ctl.update();
  }

  setFocus(f) { if (this.opts.focus !== f) { this.opts.focus = f; this.setupFlow(); } }

  disposeGroup(g) {
    g.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
      }
    });
    while (g.children.length) g.remove(g.children[0]);
  }

  update(R, st) {
    if (!this.ok) return;
    const first = !this.R;
    const lenChanged = this.R && Math.abs(this.R.L - R.L) > 0.4;
    this.R = R; this.st = st;
    this.rebuild();
    if (first || lenChanged) this.view('whole');
  }

  mat(kind, extra = {}) {
    const m = METALS[kind] || METALS.alu;
    return new THREE.MeshStandardMaterial({ color: m.color, metalness: m.metalness, roughness: m.roughness, ...extra });
  }

  shaftMaterial(finish, Lc, xray) {
    const common = { side: THREE.DoubleSide, transparent: xray, opacity: xray ? 0.22 : 1, depthWrite: !xray };
    if (finish === 'metal') { const t = TEX.brushed('#8a9097'); t.repeat.set(4, Lc / 2); return new THREE.MeshStandardMaterial({ map: t, metalness: 0.85, roughness: 0.38, ...common }); }
    if (finish === 'steel') { const t = TEX.brushed('#b9c0c8'); t.repeat.set(4, Lc / 2); return new THREE.MeshStandardMaterial({ map: t, metalness: 1, roughness: 0.22, ...common }); }
    if (finish === 'white') return new THREE.MeshPhysicalMaterial({ color: 0xf1f1ee, roughness: 0.35, clearcoat: 0.6, ...common });
    if (finish === 'camo') { const t = TEX.camo(); t.repeat.set(1, Lc / 6); return new THREE.MeshStandardMaterial({ map: t, metalness: 0.5, roughness: 0.5, ...common }); }
    if (finish === 'woodgrain' || finish === 'wood') { const t = TEX.wood(finish === 'woodgrain'); t.repeat.set(1, Lc / 8); return new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.45, clearcoat: finish === 'woodgrain' ? 0.7 : 0.2, ...common }); }
    if (finish === 'alu') return new THREE.MeshStandardMaterial({ color: 0xb9c0c9, metalness: 0.9, roughness: 0.3, ...common });
    if (finish === 'matte') return new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.7, ...common });
    const t = TEX.carbon(); t.repeat.set(6, Math.max(8, Lc * 4));
    return new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: t, metalness: 0.35, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.2, ...common });
  }

  addPart(geo, material, part, opts = {}) {
    const mesh = new THREE.Mesh(geo, material);
    mesh.userData = { part, dx: opts.dx || 0, fx: opts.fx };
    this.root.add(mesh);
    return mesh;
  }

  rebuild() {
    if (!this.ok || !this.R) return;
    const R = this.R, st = this.st;
    this.disposeGroup(this.root);
    this.disposeGroup(this.markers);
    this.disposeGroup(this.rulerGroup);
    this.labels.innerHTML = '';
    this.leaders.innerHTML = '';
    this.labelList = [];
    const L = R.L, x0 = R.B.x0, Lc = R.B.Lc;
    this.L = L;
    const od = R.sh.od, r = od / 2;
    const idr = Math.max(0.04, (R.sh.idIn || od * 0.7) / 2);
    const P = (key) => R.parts.find((p) => p.key === key);
    const info = (key, fallback) => { const p = P(key); return p ? { label: p.label, gr: p.gr } : { label: fallback, gr: 0 }; };
    const xray = this.opts.xray;
    const keepRoll = this.flowF ? this.flowF.roll : 0;
    this.flowF = new FlowField(R, st);
    this.flowF.roll = 0;
    this.root.rotation.x = 0;
    void keepRoll;

    // Shaft at true size
    const shaftGeo = new THREE.CylinderGeometry(r, r, Lc, 40, 160, true);
    shaftGeo.rotateZ(-Math.PI / 2);
    shaftGeo.translate(x0 + Lc / 2, 0, 0);
    this.shaft = this.addPart(shaftGeo, this.shaftMaterial(R.sh.shaft.finish, Lc, xray), info('shaft', 'Shaft'));
    this.shaftBase = shaftGeo.attributes.position.array.slice();
    const inner = new THREE.CylinderGeometry(idr, idr, Lc, 28, 1, true);
    inner.rotateZ(-Math.PI / 2); inner.translate(x0 + Lc / 2, 0, 0);
    this.addPart(inner, new THREE.MeshStandardMaterial({ color: 0x0a0b0d, side: THREE.BackSide, roughness: 0.9, transparent: xray, opacity: xray ? 0.15 : 1 }), info('shaft', 'Shaft'), { fx: x0 + Lc / 2 });
    for (const xe of [x0, L]) {
      const ring = new THREE.RingGeometry(idr, r, 40);
      ring.rotateY(Math.PI / 2); ring.translate(xe, 0, 0);
      this.addPart(ring, new THREE.MeshStandardMaterial({ color: 0x2a2d33, side: THREE.DoubleSide, roughness: 0.6 }), info('shaft', 'Shaft'), { fx: xe });
    }
    if (P('wrap')) {
      const wl = +st.rear.wrapLen || 4;
      const wt = TEX.wrap(st.fletch.cock || '#ff6a13');
      wt.repeat.set(1, Math.max(1, wl / 1.5));
      this.addPart(cyl(r * 1.012, wl, x0 + wl / 2, 40, true), new THREE.MeshStandardMaterial({ map: wt, roughness: 0.5, side: THREE.DoubleSide }), info('wrap', 'Wrap'), { fx: x0 + wl / 2 });
    }
    // Insert, outsert, collar, footer, weights
    const f = st.front;
    const insP = P('insert');
    const li = +f.insertLen || 0.6;
    if (insP) {
      const insMat = this.mat(insP.mat || 'alu');
      if (insP.kind === 'insert' || insP.kind === 'weight') {
        this.addPart(cyl(idr * 0.97, li, L - li / 2, 28), insMat, info('insert', 'Insert'), { dx: 2.4, fx: L - li / 2 });
        this.addPart(cyl(r * 1.0, 0.05, L + 0.025, 40), insMat.clone(), info('insert', 'Insert'), { dx: 2.4, fx: L });
      } else if (insP.kind === 'halfout') {
        this.addPart(cyl(idr * 0.97, 0.5, L - 0.25, 28), insMat, info('insert', 'Half-out'), { dx: 2.4, fx: L - 0.25 });
        const go = lathe([[r * 1.04, 0], [r * 1.04, 0.05], [r * 1.0, 0.07]], 40); go.translate(L, 0, 0);
        this.addPart(go, insMat.clone(), info('insert', 'Half-out'), { dx: 2.4, fx: L });
      } else if (insP.kind === 'outsert') {
        this.addPart(cyl(r * 1.12, 0.55, L - 0.275, 40), insMat, info('insert', 'Outsert'), { dx: 2.4, fx: L - 0.27 });
        this.addPart(cyl(r * 1.12, 0.05, L + 0.025, 40), insMat.clone(), info('insert', 'Outsert'), { dx: 2.4, fx: L });
      }
    }
    if (P('collar')) this.addPart(cyl(r * 1.15, 0.22, L - 0.11, 40), this.mat('alu', { color: 0x9aa4b0 }), info('collar', 'Collar'), { dx: 1.6, fx: L - 0.1 });
    const footP = P('footer');
    if (footP) { const fl2 = +f.footerLen || 2; this.addPart(cyl(r * 1.11, fl2, L - fl2 / 2, 40), this.mat(footP.label.toLowerCase().includes('carbon') ? 'carbon' : 'alu'), info('footer', 'Footer'), { dx: 1.2, fx: L - fl2 / 2 }); }
    if (P('weight')) this.addPart(cyl(idr * 0.9, 0.3, L - li - 0.15, 24), this.mat('brass'), info('weight', 'Added weight'), { dx: 2.0, fx: L - li });

    this.buildPoint(R, st, r, info('point', 'Point'));
    this.buildNock(R, st, r, idr, x0, info('nock', 'Nock'));
    if (P('nockcollar')) this.addPart(cyl(r * 1.07, 0.18, x0 + 0.09, 40), this.mat('alu', { color: 0x7d8796 }), info('nockcollar', 'Nock collar'), { dx: -1.2, fx: x0 });
    if (P('bushing')) this.addPart(cyl(idr * 0.97, 0.3, x0 + 0.15, 24), this.mat('steel'), info('bushing', 'Bushing'), { dx: -1.6, fx: x0 });
    this.buildVanes(R, st, r, info('vanes', 'Fletching'));

    // Markers
    const yb = -r - 0.18;
    const bp = R.bp;
    const fulcrum = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.4, 4), new THREE.MeshStandardMaterial({ color: 0xff7a1a, metalness: 0.2, roughness: 0.4, emissive: 0x401800 }));
    fulcrum.position.set(bp, yb - 0.2, 0);
    this.markers.add(fulcrum);
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.5, 0.02), new THREE.MeshBasicMaterial({ color: 0x7c8799 }));
    tick.position.set(L / 2, yb - 0.25, 0);
    this.markers.add(tick);
    const bracketY = yb - 0.7;
    this.markers.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(L / 2, bracketY, 0), new THREE.Vector3(bp, bracketY, 0)]), new THREE.LineBasicMaterial({ color: 0xff9a4a })));
    this.addLabel(new THREE.Vector3(bp, yb - 0.45, 0), `Balance point ${bp.toFixed(2)} in`, 'lbl-bp');
    // gold balance zone: where the balance point sits when FOC is in the sweet spot for this bow and use
    let focTxt = `FOC ${R.foc.toFixed(1)}%`;
    if (R.targets) {
      const [f0, f1] = R.targets.foc;
      const z0 = L * (0.5 + f0 / 100), z1 = L * (0.5 + f1 / 100);
      const inZone = R.foc >= f0 && R.foc <= f1;
      const zone = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.05, z1 - z0), 0.05, 0.9), new THREE.MeshBasicMaterial({ color: 0xf5c518, transparent: true, opacity: 0.55, depthWrite: false }));
      zone.position.set((z0 + z1) / 2, -r - 0.07, 0);
      this.markers.add(zone);
      if (inZone) { fulcrum.material.color.setHex(0xf5c518); fulcrum.material.emissive.setHex(0x3a2c00); }
      focTxt += ` (gold ${f0} to ${f1}%)`;
    }
    this.addLabel(new THREE.Vector3((L / 2 + bp) / 2, bracketY - 0.35, 0), focTxt, 'lbl-foc' + (R.targets && R.foc >= R.targets.foc[0] && R.foc <= R.targets.foc[1] ? ' gold' : ''));
    if (R.stab) {
      const cpm = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), new THREE.MeshStandardMaterial({ color: 0x3ad1c2, emissive: 0x0c3a36 }));
      cpm.position.set(R.stab.cp, r + 0.35, 0);
      this.markers.add(cpm);
      this.addLabel(new THREE.Vector3(R.stab.cp, r + 0.62, 0), `Aero center ${R.stab.cp.toFixed(1)} in`, 'lbl-cp', { hideExplode: true });
    }
    if (this.opts.flex && R.modes && R.modes.modes[0] && R.spine.ratio != null) {
      this.addLabel(new THREE.Vector3(L * 0.55, r + 0.75, 0), `Flex ${R.modes.modes[0].f.toFixed(0)} Hz, spine match ${R.spine.ratio.toFixed(3)}`, 'lbl-node', { hideExplode: true });
    }
    if (this.opts.flex && R.modes && R.modes.modes[0]) {
      for (const nx of R.modes.modes[0].nodes) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.06, 0.01, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffd34d }));
        ring.rotation.y = Math.PI / 2; ring.position.set(nx, 0, 0);
        this.markers.add(ring);
        this.addLabel(new THREE.Vector3(nx, r + 0.3, 0), 'Node', 'lbl-node');
      }
    }
    const rl = L + 3;
    const ruler = new THREE.Mesh(new THREE.PlaneGeometry(rl, 0.7), new THREE.MeshBasicMaterial({ map: rulerTexture(rl), transparent: true, opacity: 0.95, side: THREE.DoubleSide }));
    ruler.rotation.x = -Math.PI / 2.6;
    ruler.position.set(rl / 2, -2.1, 0.6);
    this.rulerGroup.add(ruler);
    this.addLabel(new THREE.Vector3(2.2, -2.1, 1.35), 'Ruler: inches from nock groove', 'lbl-r', { hideExplode: true });
    this.addExplodeLabels(R, st, r);

    this.setupFlow();
    this.setupForces();
  }

  buildPoint(R, st, r, inf) {
    buildHead({ R, st, open: this.opts.open, add: (g, m, fx) => this.addPart(g, m, inf, { dx: 4.2, fx }) });
  }

  buildNock(R, st, r, idr, x0, inf) {
    const nk = R.B.nock;
    const color = new THREE.Color(st.fletch.cock || '#ff6a13');
    const lighted = nk.kind === 'lighted';
    const nm = new THREE.MeshPhysicalMaterial({ color: lighted ? 0xff3b3b : color, roughness: 0.35, metalness: 0, transmission: lighted ? 0.4 : 0, transparent: lighted, opacity: lighted ? 0.85 : 1, emissive: lighted ? 0xff1f1f : 0x000000, emissiveIntensity: lighted ? 1.4 : 0 });
    const dx = -2.6, fx = 0.1;
    const rn = r * 0.98;
    if (nk.kind === 'pin') this.addPart(cyl(0.045, 0.32, x0 - 0.16, 16), this.mat('steel'), inf, { dx, fx });
    const body = lathe([[rn * 0.92, 0], [rn, 0.04], [rn, Math.max(0.05, x0)]], 40);
    this.addPart(body, nm, inf, { dx, fx });
    const shankLen = lighted ? 1.0 : 0.35;
    this.addPart(cyl(idr * 0.95, shankLen, x0 + shankLen / 2, 20), nm.clone(), inf, { dx, fx });
    if (nk.kind === 'xbow') { this.addPart(cyl(rn, 0.12, -0.06, 40), nm.clone(), inf, { dx, fx }); return; }
    const gap = Math.min(0.12, rn * 1.2), depth = 0.21;
    const tm = Math.acos(Math.min(0.99, gap / 2 / rn));
    for (const sgn of [1, -1]) {
      const shp = new THREE.Shape();
      const N = 16;
      for (let i = 0; i <= N; i++) {
        const th = -tm + (2 * tm * i) / N;
        const u = sgn * rn * Math.cos(th), v = rn * Math.sin(th);
        if (i === 0) shp.moveTo(u, v); else shp.lineTo(u, v);
      }
      shp.closePath();
      const g = new THREE.ExtrudeGeometry(shp, { depth, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.008, bevelSegments: 2 });
      g.rotateY(-Math.PI / 2);
      this.addPart(g, nm.clone(), inf, { dx, fx });
    }
    if (lighted) {
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xff3030, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.scale.set(0.6, 0.6, 0.6);
      glow.position.set(-0.12, 0, 0);
      glow.userData = { part: inf, dx, fx };
      this.root.add(glow);
    }
  }

  buildVanes(R, st, r, inf) {
    const fl = st.fletch;
    const n = +fl.count || 3;
    const len = +fl.len, h = +fl.h, dist = +fl.dist;
    const prof = VANE_PROFILES[fl.profile] || VANE_PROFILES.shield;
    const mat = fl.mat || 'vane';
    const thick = mat === 'feather' ? 0.012 : mat === 'spin' ? 0.006 : 0.03;
    const hand = fl.hand === 'left' ? -1 : 1;
    const hel = (hand * (+fl.helical || 0) * Math.PI) / 180;
    const off = (hand * (+fl.offset || 0) * Math.PI) / 180;
    const wrapVerts = (g, base, depth, taper, curl) => {
      const pos = g.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const s = pos.getX(v), y = pos.getY(v);
        let z = pos.getZ(v) - depth / 2;
        if (taper) z *= 1 - 0.6 * Math.min(1, y / h);
        if (curl) z += 0.12 * Math.pow(y / h, 2);
        const rho = r * 0.995 + y;
        const phi = base + ((s - len / 2) * Math.tan(hel)) / r + ((s - len / 2) * Math.tan(off)) / rho;
        const c = Math.cos(phi), sn = Math.sin(phi);
        pos.setXYZ(v, dist + s, rho * c - z * sn, rho * sn + z * c);
      }
      g.computeVertexNormals();
    };
    const shape = new THREE.Shape();
    shape.moveTo(prof[0][0] * len, prof[0][1] * h);
    for (let i = 1; i < prof.length; i++) shape.lineTo(prof[i][0] * len, prof[i][1] * h);
    shape.closePath();
    for (let i = 0; i < n; i++) {
      const base = (i * 2 * Math.PI) / n + Math.PI / 2;
      const color = i === 0 ? (fl.cock || '#ff6a13') : (fl.color || '#f4f4f0');
      const g0 = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 4, steps: 1 });
      const g = subdivideX(g0, len, 14);
      wrapVerts(g, base, thick, mat === 'vane', mat === 'spin');
      let m;
      if (mat === 'feather') {
        const t = TEX.feather(color);
        t.repeat.set(1 / len, 1 / h);
        m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, side: THREE.DoubleSide, transparent: true, opacity: 0.97 });
      } else m = new THREE.MeshStandardMaterial({ color, roughness: mat === 'spin' ? 0.2 : 0.5, metalness: 0, side: THREE.DoubleSide, transparent: mat === 'spin', opacity: mat === 'spin' ? 0.85 : 1 });
      this.addPart(g, m, inf, { dx: -0.8, fx: dist + len / 2 });
      if (mat !== 'spin') {
        const foot = new THREE.BoxGeometry(len * 0.98, 0.012, mat === 'feather' ? 0.05 : 0.075, 14, 1, 2);
        foot.translate(len / 2, 0.006, 0);
        wrapVerts(foot, base, 0, false, false);
        this.addPart(foot, new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide }), inf, { dx: -0.8, fx: dist + len / 2 });
      }
    }
  }

  addLabel(pos, text, cls = '', o = {}) {
    const d = document.createElement('div');
    d.className = 'lbl ' + cls;
    if (o.html) d.innerHTML = text; else d.textContent = text;
    this.labels.appendChild(d);
    const lb = { pos, el: d, ...o };
    if (o.explode) {
      lb.line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      lb.line.setAttribute('class', 'lbl-lead');
      this.leaders.appendChild(lb.line);
    }
    this.labelList.push(lb);
    return lb;
  }

  // Exploded view: every part with its real name and weight, glue included, plus the total.
  addExplodeLabels(R, st, r) {
    const DX = { point: 4.2, insert: 2.4, insertglue: 2.4, collar: 1.6, footer: 1.2, footerglue: 1.2, weight: 2.0, nock: -2.6, nockcollar: -1.2, bushing: -1.6, vanes: -0.8, fletchglue: -0.8, wrap: 0, shaft: 0, extra: 0 };
    const short = (p) => {
      if (p.key === 'shaft') return `${R.sh.name.replace(/ \(.*\)/, '')} ${R.sh.sizeLabel} shaft, ${R.B.Lc.toFixed(2)} in`;
      if (p.key === 'point') return R.pt.label;
      if (p.key === 'vanes') return `${st.fletch.count} x ${getVaneName(st)}`;
      if (p.group === 'glue') {
        const m = p.label.match(/^([^:]+):\s*([^,]+)/);
        return m ? `${m[1]} (${m[2].replace(/ fletching glue$/i, '').toLowerCase().replace(/^ca$/, 'CA')})` : p.label;
      }
      return p.label.replace(/ \(typical\)/, '');
    };
    const ex = this.opts.explode;
    for (const p of R.parts) {
      const dx = DX[p.key] != null ? DX[p.key] : 0;
      const glue = p.group === 'glue';
      let x = p.x, y = r + 0.45;
      if (p.key === 'vanes' || p.key === 'fletchglue') y = r + +st.fletch.h + 0.25;
      if (p.key === 'point') { x = R.L + R.pt.len * 0.5; y = Math.max(r, (+st.front.cut || 0.6) / 2) + 0.25; }
      if (glue) y -= 0.0;
      const html = `<b>${escHtml(short(p))}</b><span>${p.gr.toFixed(1)} gr  =  ${(p.gr * GR_G).toFixed(2)} g</span>`;
      this.addLabel(new THREE.Vector3(x, y + (glue ? 0.35 : 0), 0), html, 'lbl-ex' + (glue ? ' glue' : ''), { html: true, explode: true, dx, anchor: new THREE.Vector3(x, glue ? 0 : y - 0.3, 0) });
    }
    this.addLabel(new THREE.Vector3(R.L / 2, 3.1, 0), `<b>Total ${R.total.toFixed(1)} gr  =  ${R.grams.toFixed(2)} g</b><span>${R.parts.length} parts, glue included</span>`, 'lbl-ex total', { html: true, explode: true, dx: 0 });
    void ex;
  }

  // --------------------------------------------------------------- airflow
  setupFlow() {
    if (!this.flowF) return;
    if (this.flow) { this.flowGroup.remove(this.flow); this.flow.geometry.dispose(); this.flow.material.dispose(); this.flow = null; }
    const F = this.flowF;
    const focus = this.opts.focus;
    const sheet = this.opts.style === 'sheet' && focus !== 'fletch';
    const N = sheet ? (focus === 'all' ? 380 : 320) : (focus === 'all' ? 800 : 600), K = 18;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(N * (K - 1) * 2 * 3), col = new Float32Array(N * (K - 1) * 2 * 4);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 4));
    const m = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false });
    this.flow = new THREE.LineSegments(g, m);
    this.flow.frustumCulled = false;
    this.flowGroup.add(this.flow);
    const fl = this.st.fletch;
    let x1, x2, rIn, rOut;
    if (focus === 'front') { x1 = F.L - 5; x2 = F.tip + 1.4; rIn = 0.004; rOut = Math.max(0.9, (F.blades ? F.blades.cut / 2 : 0.3) + 0.5); }
    else if (focus === 'fletch') { x1 = +fl.dist - 5; x2 = +fl.dist + +fl.len + 2.2; rIn = F.r + 0.004; rOut = F.r + F.vh + 0.55; }
    else if (focus === 'wake') { x1 = -13; x2 = +fl.dist + +fl.len + 1.2; rIn = F.r + 0.004; rOut = F.r + F.vh + 0.35; }
    else { x1 = -12; x2 = F.tip + 2.2; rIn = 0.004; rOut = 2.2; }
    let tip = null;
    if (focus === 'fletch' || focus === 'wake') tip = { n: F.vn, x: F.vd + F.vl, r: F.r + F.vh * 0.9, angle: (k) => F.vaneAngle(k, F.vd + F.vl * 0.7) };
    else if (focus === 'front' && F.blades) tip = { n: F.blades.n, x: F.L + F.blades.b0 + 0.15, r: F.blades.r0 + F.blades.hb * 0.92, angle: (k) => F.bladeAngle(k) };
    this.fs = { N, K, x1, x2, rIn, rOut, sheet, tip, head: 0, px: new Float32Array(N), py: new Float32Array(N), pz: new Float32Array(N), hist: new Float32Array(N * K * 3), histC: new Float32Array(N * K * 4) };
    for (let i = 0; i < N; i++) this.spawn(i, true);
  }

  spawn(i, anywhere) {
    const fs = this.fs, F = this.flowF;
    let x = anywhere ? fs.x1 + Math.random() * (fs.x2 - fs.x1) : fs.x2;
    let y, z;
    const tracer = fs.tip && Math.random() < 0.3;
    if (tracer) {
      // smoke released just ahead of a vane or blade tip, to show its tip vortex
      const T = fs.tip;
      const k = Math.floor(Math.random() * T.n);
      const ang = T.angle(k) + (Math.random() - 0.5) * 0.25;
      const rr = T.r + (Math.random() - 0.5) * 0.08;
      if (!anywhere) x = T.x + 0.4 + Math.random() * 0.4;
      else x = T.x - Math.random() * 6;
      y = rr * Math.cos(ang); z = rr * Math.sin(ang);
    } else if (fs.sheet) {
      // wind tunnel style: a thin sheet of smoke through the arrow's axis, facing the camera
      const rr = fs.rIn + (fs.rOut - fs.rIn) * Math.pow(Math.random(), 2.4);
      y = (Math.random() < 0.5 ? -1 : 1) * rr;
      z = (Math.random() - 0.5) * 0.025;
    } else {
      const near = Math.random() < (fs.rOut > 1.5 ? 0.7 : 1);
      let rr;
      if (near) { const span = Math.min(fs.rOut, 0.9) - fs.rIn; rr = fs.rIn + span * Math.pow(Math.random(), 1.8); }
      else rr = 0.9 + Math.random() * (fs.rOut - 0.9);
      const th = Math.random() * Math.PI * 2;
      y = rr * Math.cos(th); z = rr * Math.sin(th);
    }
    const a = F.rb(x);
    const r0 = Math.hypot(y, z);
    if (a > 0 && r0 < a + 0.004) {
      if (fs.sheet) y = Math.sign(y || 1) * (a + 0.004 + Math.abs(y));
      else { const k = (a + 0.004 + r0) / Math.max(r0, 1e-4); y *= k; z *= k; }
    }
    fs.px[i] = x; fs.py[i] = y; fs.pz[i] = z;
    const base = i * fs.K * 3;
    for (let k = 0; k < fs.K; k++) { fs.hist[base + k * 3] = x; fs.hist[base + k * 3 + 1] = y; fs.hist[base + k * 3 + 2] = z; }
    const cb = i * fs.K * 4;
    for (let k = 0; k < fs.K; k++) { fs.histC[cb + k * 4] = 0.62; fs.histC[cb + k * 4 + 1] = 0.7; fs.histC[cb + k * 4 + 2] = 0.8; fs.histC[cb + k * 4 + 3] = 0; }
  }

  respawnAll() { if (this.fs) for (let i = 0; i < this.fs.N; i++) this.spawn(i, true); }

  stepFlow(dt) {
    const fs = this.fs, F = this.flowF;
    if (!fs || !this.flow) return;
    const on = this.opts.flow && this.explodeT < 0.05;
    this.flow.visible = on;
    if (!on) return;
    const U = ((this.L + 5) / 4.2) * this.opts.slow;
    const v = [0, 0, 0, 0, 0], v2 = [0, 0, 0, 0, 0];
    const prev = [0, 0, 0], cur = [0, 0, 0], c = [0, 0, 0, 0];
    fs.head = (fs.head + 1) % fs.K;
    const vh = F.vh, vEnd = F.vd + F.vl;
    for (let i = 0; i < fs.N; i++) {
      let x = fs.px[i], y = fs.py[i], z = fs.pz[i];
      const rho = Math.hypot(y, z);
      const a = F.rb(x);
      const near = (x > F.tail - 1.5 && x < F.tip + 1 && rho < a + 0.45) || (x > F.vd - 1 && x < vEnd + 1 && rho < F.r + vh + 0.4) || (F.blades && x > F.L && x < F.tip + 0.5 && rho < F.blades.cut / 2 + 0.3);
      const ns = near ? 4 : 1;
      const h = (dt * U) / ns;
      for (let s = 0; s < ns; s++) {
        F.vel(x, y, z, v);
        F.vel(x + 0.5 * h * v[0], y + 0.5 * h * v[1], z + 0.5 * h * v[2], v2);
        prev[0] = x; prev[1] = y; prev[2] = z;
        cur[0] = x + h * v2[0]; cur[1] = y + h * v2[1]; cur[2] = z + h * v2[2];
        if (v2[4] < 0.97 && x < F.tail) { const j = (1 - v2[4]) * 0.5 * h; cur[1] += (Math.random() - 0.5) * j; cur[2] += (Math.random() - 0.5) * j; }
        F.collide(prev, cur);
        x = cur[0]; y = cur[1]; z = cur[2];
      }
      fs.px[i] = x; fs.py[i] = y; fs.pz[i] = z;
      flowColor(v2[3], v2[4], c);
      const cb = i * fs.K * 4 + fs.head * 4;
      fs.histC[cb] = c[0]; fs.histC[cb + 1] = c[1]; fs.histC[cb + 2] = c[2]; fs.histC[cb + 3] = c[3];
      const base = i * fs.K * 3 + fs.head * 3;
      fs.hist[base] = x; fs.hist[base + 1] = y; fs.hist[base + 2] = z;
      if (x < fs.x1 || x > fs.x2 + 3 || Math.hypot(y, z) > fs.rOut + 2.5) this.spawn(i, false);
    }
    const pos = this.flow.geometry.attributes.position.array;
    const col = this.flow.geometry.attributes.color.array;
    const K = fs.K;
    let o = 0;
    let oc = 0;
    const HC = fs.histC;
    for (let i = 0; i < fs.N; i++) {
      const hb = i * K * 3, hc = i * K * 4;
      for (let j = 0; j < K - 1; j++) {
        const a = (fs.head - j + K) % K, b = (fs.head - j - 1 + K) % K;
        const fa = Math.pow(1 - j / (K - 1), 1.3), fb = Math.pow(1 - (j + 1) / (K - 1), 1.3);
        pos[o] = fs.hist[hb + a * 3]; pos[o + 1] = fs.hist[hb + a * 3 + 1]; pos[o + 2] = fs.hist[hb + a * 3 + 2];
        pos[o + 3] = fs.hist[hb + b * 3]; pos[o + 4] = fs.hist[hb + b * 3 + 1]; pos[o + 5] = fs.hist[hb + b * 3 + 2];
        const ca = hc + a * 4, cb2 = hc + b * 4;
        col[oc] = HC[ca]; col[oc + 1] = HC[ca + 1]; col[oc + 2] = HC[ca + 2]; col[oc + 3] = (0.2 + 0.8 * HC[ca + 3]) * fa;
        col[oc + 4] = HC[cb2]; col[oc + 5] = HC[cb2 + 1]; col[oc + 6] = HC[cb2 + 2]; col[oc + 7] = (0.2 + 0.8 * HC[cb2 + 3]) * fb;
        o += 6; oc += 8;
      }
    }
    this.flow.geometry.attributes.position.needsUpdate = true;
    this.flow.geometry.attributes.color.needsUpdate = true;
  }

  setupForces() {
    this.disposeGroup(this.forceGroup);
    this.forceArrows = [];
    const F = this.flowF;
    const count = F.vn + (F.blades ? F.blades.n : 0);
    for (let i = 0; i < count; i++) {
      const a = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 0.3, 0x3ddc84, 0.08, 0.05);
      this.forceGroup.add(a);
      this.forceArrows.push(a);
    }
  }

  updateForces() {
    const F = this.flowF;
    const show = this.opts.forces && this.explodeT < 0.05;
    const list = F.forces();
    const dir = new THREE.Vector3(), org = new THREE.Vector3();
    list.forEach((it, i) => {
      const a = this.forceArrows[i];
      if (!a) return;
      const mag = Math.abs(it.F) * 30;
      a.visible = show && mag > 0.04;
      if (!a.visible) return;
      const sg = Math.sign(it.F);
      dir.set(0, -Math.sin(it.phi) * sg, Math.cos(it.phi) * sg);
      org.set(it.x, it.r * Math.cos(it.phi), it.r * Math.sin(it.phi));
      a.position.copy(org);
      a.setDirection(dir);
      const len = Math.min(1.6, mag);
      a.setLength(len, Math.min(0.12, len * 0.4), Math.min(0.07, len * 0.25));
      a.setColor(it.kind === 'vane' ? 0x3ddc84 : 0xff5c5c);
    });
  }

  updateHud() {
    const F = this.flowF, R = this.R;
    if (!F || !R) return;
    const lines = [];
    const deg = this.opts.alphaDeg;
    const rpm = R.spin ? R.spin.rpmAt(R.v0) : 0;
    if (this.opts.phase === 'launch') lines.push(`<b>Leaving the bow.</b> The vanes meet the air at ${((F.deltaF * 180) / Math.PI).toFixed(1)} deg, push it sideways (the swirl behind the fletching) and start the spin.`);
    else lines.push(`<b>Steady flight.</b> Spinning about ${Math.round(rpm).toLocaleString()} rpm, so the vanes nearly line up with the air and only a little swirl is left.`);
    if (deg > 0) {
      const ratio = R.stab ? R.stab.ratio : 0;
      lines.push(`<b>Air ${deg} deg off the nose.</b> Green arrows: the fletching pushes the tail back in line. ${F.blades ? `Red arrows: the broadhead blades steer the nose off line at about ${Math.round(ratio * 100)}% of the fletching's correcting torque.` : `The point adds only about ${Math.round(ratio * 100)}% steering against it.`} ${ratio < 1 ? 'The arrow straightens out.' : 'The head wins: expect planing.'}`);
    }
    const dv = F.delta(F.tip - (F.vd + F.vl / 2));
    lines.push(`Boundary layer at the fletching: about ${dv.toFixed(2)} in thick. Your vanes stand ${F.vh.toFixed(2)} in tall.`);
    this.hud.innerHTML = lines.map((l) => `<p>${l}</p>`).join('');
  }

  // --------------------------------------------------------------- frame loop
  frame() {
    if (!this.ok) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    const R = this.R, F = this.flowF;
    if (R && F) {
      const U = ((this.L + 5) / 4.2) * this.opts.slow;
      F.alpha = (this.opts.alphaDeg * Math.PI) / 180;
      F.phase = this.opts.phase;
      F.roll += F.p * U * dt;
      F.update();
      this.root.rotation.x = F.roll;
      const target = this.opts.explode ? 1 : 0;
      this.explodeT += (target - this.explodeT) * Math.min(1, dt * 5);
      const mode = R.modes && R.modes.modes[0];
      const amp = this.opts.flex && mode ? 0.4 * Math.sin(this.time * 2 * Math.PI * 0.9) : 0;
      const wAt = (x) => {
        if (!mode) return 0;
        const sh = mode.shape;
        if (x <= sh[0].x) return sh[0].w;
        if (x >= sh[sh.length - 1].x) return sh[sh.length - 1].w;
        for (let i = 1; i < sh.length; i++) if (sh[i].x >= x) { const a = sh[i - 1], b = sh[i]; return a.w + ((x - a.x) / (b.x - a.x)) * (b.w - a.w); }
        return 0;
      };
      for (const c of this.root.children) {
        if (c === this.shaft) continue;
        c.position.x = (c.userData.dx || 0) * this.explodeT;
        c.position.y = c.userData.fx != null ? wAt(c.userData.fx) * amp : 0;
      }
      if (this.shaft) {
        const p = this.shaft.geometry.attributes.position, base = this.shaftBase;
        if (amp || this.flexWas) {
          for (let v = 0; v < p.count; v++) p.array[v * 3 + 1] = base[v * 3 + 1] + (amp ? wAt(base[v * 3]) * amp : 0);
          p.needsUpdate = true;
        }
        this.flexWas = !!amp;
      }
      this.stepFlow(dt);
      this.updateForces();
      if (!this.hudT || now - this.hudT > 400) { this.updateHud(); this.hudT = now; }
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.root.children, false);
      const hit = hits.length ? hits[0].object : null;
      if (hit !== this.hovered) {
        if (this.hovered && this.hovered.material && this.hovered.material.emissive) this.hovered.material.emissive.setHex(this.hovered.userData.e0 || 0);
        this.hovered = hit;
        if (hit && hit.material && hit.material.emissive) { hit.userData.e0 = hit.material.emissive.getHex(); hit.material.emissive.setHex(0x3a2a10); }
      }
      if (this.tipEl) {
        if (hit && hit.userData.part) {
          const p = hit.userData.part;
          this.tipEl.style.display = 'block';
          this.tipEl.innerHTML = `<b>${p.label}</b>${p.gr ? `<span>${p.gr.toFixed(1)} gr  /  ${(p.gr * GR_G).toFixed(2)} g</span>` : ''}`;
          if (this.pointerPx) { this.tipEl.style.left = this.pointerPx[0] + 14 + 'px'; this.tipEl.style.top = this.pointerPx[1] + 10 + 'px'; }
        } else this.tipEl.style.display = 'none';
      }
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    const w = this.el.clientWidth, h = this.el.clientHeight;
    const v = new THREE.Vector3();
    const placed = [];
    const exOn = this.explodeT > 0.45;
    const tmp = new THREE.Vector3(), a2 = new THREE.Vector3();
    for (const lb of this.labelList) {
      const show = this.opts.labels && (lb.explode ? exOn : !(lb.hideExplode && exOn));
      lb.el.style.display = show ? 'block' : 'none';
      if (lb.line) lb.line.style.display = 'none';
      if (!show) continue;
      if (lb.explode) tmp.set(lb.pos.x + (lb.dx || 0) * this.explodeT, lb.pos.y, lb.pos.z);
      else tmp.copy(lb.pos);
      v.copy(tmp).project(this.camera);
      if (v.z > 1 || v.z < -1) { lb.el.style.display = 'none'; continue; }
      if (!lb.w) { lb.w = lb.el.offsetWidth; lb.h = lb.el.offsetHeight; }
      // keep labels inside the view and push them apart when they would stack on each other
      let cx = ((v.x + 1) / 2) * w, cy = ((1 - v.y) / 2) * h;
      const offScreen = cx < 0 || cx > w || cy < 0 || cy > h;
      if (offScreen && !(lb.explode && cx > -lb.w / 2 && cx < w + lb.w / 2 && cy > 0 && cy < h)) { lb.el.style.display = 'none'; continue; }
      cx = Math.min(Math.max(cx, lb.w / 2 + 4), w - lb.w / 2 - 4);
      for (let tries = 0; tries < 6; tries++) {
        const hit = placed.find((q) => Math.abs(q.x - cx) < (q.w + lb.w) / 2 + 4 && Math.abs(q.y - cy) < (q.h + lb.h) / 2 + 2);
        if (!hit) break;
        cy = hit.y + (cy >= hit.y ? 1 : -1) * ((hit.h + lb.h) / 2 + 3);
      }
      placed.push({ x: cx, y: cy, w: lb.w, h: lb.h });
      lb.el.style.transform = `translate(-50%, -50%) translate(${cx}px, ${cy}px)`;
      if (lb.line && lb.anchor) {
        a2.set(lb.anchor.x + (lb.dx || 0) * this.explodeT, lb.anchor.y, lb.anchor.z).project(this.camera);
        const ax = ((a2.x + 1) / 2) * w, ay = ((1 - a2.y) / 2) * h;
        lb.line.setAttribute('x1', ax); lb.line.setAttribute('y1', ay);
        lb.line.setAttribute('x2', cx); lb.line.setAttribute('y2', cy + (cy < ay ? lb.h / 2 : -lb.h / 2));
        lb.line.style.display = 'block';
      }
    }
  }

  snapshot() { return this.ok ? this.renderer.domElement.toDataURL('image/png') : null; }
}

// Split an extruded vane along its length so wrapping it around the shaft stays smooth.
function subdivideX(geo, len, n) {
  const src = geo.index ? geo.toNonIndexed() : geo;
  if (src !== geo) geo.dispose();
  const P = src.attributes.position, UV = src.attributes.uv;
  const outP = [], outUV = [];
  const lim = (len / n) * 1.05;
  const lerp = (a, b, t) => a + (b - a) * t;
  for (let t = 0; t < P.count; t += 3) {
    const stack = [[0, 1, 2].map((k) => ({ x: P.getX(t + k), y: P.getY(t + k), z: P.getZ(t + k), u: UV ? UV.getX(t + k) : 0, v: UV ? UV.getY(t + k) : 0 }))];
    let guard = 0;
    while (stack.length && guard++ < 4000) {
      const tr = stack.pop();
      const sx = Math.max(tr[0].x, tr[1].x, tr[2].x) - Math.min(tr[0].x, tr[1].x, tr[2].x);
      if (sx < lim) { for (const q of tr) { outP.push(q.x, q.y, q.z); outUV.push(q.u, q.v); } continue; }
      let e = 0, best = -1;
      for (let k = 0; k < 3; k++) { const d = Math.abs(tr[k].x - tr[(k + 1) % 3].x); if (d > best) { best = d; e = k; } }
      const a = tr[e], b = tr[(e + 1) % 3], c = tr[(e + 2) % 3];
      const m = { x: lerp(a.x, b.x, 0.5), y: lerp(a.y, b.y, 0.5), z: lerp(a.z, b.z, 0.5), u: lerp(a.u, b.u, 0.5), v: lerp(a.v, b.v, 0.5) };
      stack.push([a, m, c], [m, b, c]);
    }
  }
  src.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(outP, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(outUV, 2));
  return g;
}
