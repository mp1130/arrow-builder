// Arrow Lab 3D viewer (Three.js). Builds the arrow to scale from the computed build,
// shows balance point, center of pressure, airflow, spin, shaft flex and an exploded view.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VANE_PROFILES, GR_G } from './physics.js';

const METALS = {
  alu: { color: 0xc9ced6, metalness: 0.9, roughness: 0.28 },
  brass: { color: 0xd4a545, metalness: 1.0, roughness: 0.25 },
  steel: { color: 0x9aa1aa, metalness: 1.0, roughness: 0.22 },
  ti: { color: 0x8f98a6, metalness: 0.9, roughness: 0.35 },
  carbon: { color: 0x22252b, metalness: 0.3, roughness: 0.4 },
  plastic: { color: 0x333333, metalness: 0.0, roughness: 0.6 },
};

function carbonTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#16181c'; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      const odd = (i + j) % 2;
      const grd = g.createLinearGradient(i * 8, j * 8, i * 8 + 8, j * 8 + 8);
      grd.addColorStop(0, odd ? '#202329' : '#121418');
      grd.addColorStop(1, odd ? '#2b2f36' : '#1a1d22');
      g.fillStyle = grd; g.fillRect(i * 8, j * 8, 8, 8);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function wrapTexture(color) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, 256, 32);
  g.fillStyle = color;
  for (let i = 0; i < 256; i += 32) { g.fillRect(i, 0, 14, 32); }
  g.fillStyle = '#111'; g.fillRect(0, 0, 6, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function rulerTexture(lenIn) {
  const px = 48;
  const c = document.createElement('canvas');
  c.width = Math.min(4096, Math.ceil(lenIn * px)); c.height = 64;
  const s = c.width / lenIn;
  const g = c.getContext('2d');
  g.fillStyle = '#1b2029'; g.fillRect(0, 0, c.width, 64);
  g.strokeStyle = '#8a94a6'; g.fillStyle = '#c9d1dd';
  g.font = '22px system-ui, sans-serif'; g.textAlign = 'center';
  for (let i = 0; i <= lenIn * 4; i++) {
    const x = (i / 4) * s;
    const h = i % 4 === 0 ? 26 : i % 2 === 0 ? 16 : 9;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.lineWidth = i % 4 === 0 ? 2 : 1; g.stroke();
    if (i % 8 === 0 && i > 0) g.fillText(String(i / 4), x, 56);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function lathe(points, segs = 40) {
  const g = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), segs);
  g.rotateZ(-Math.PI / 2);
  return g;
}

function cyl(r, len, x, segs = 32, open = false) {
  const g = new THREE.CylinderGeometry(r, r, len, segs, 1, open);
  g.rotateZ(-Math.PI / 2);
  g.translate(x, 0, 0);
  return g;
}

export class ArrowViewer {
  constructor(el, toolsEl, tipEl) {
    this.el = el; this.toolsEl = toolsEl; this.tipEl = tipEl;
    this.opts = { xray: false, flow: true, spin: true, flex: false, labels: true, explode: false, thick: 1.5, open: false };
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
    this.scene.background = new THREE.Color(0x0d1015);
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.02, 600);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.addEventListener('start', () => { this.userMoved = true; });
    this.scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x1a1410, 0.6));
    const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(8, 18, 14); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x9fc4ff, 0.7); rim.position.set(-14, 6, -12); this.scene.add(rim);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.markers = new THREE.Group();
    this.scene.add(this.markers);
    this.flowGroup = new THREE.Group();
    this.scene.add(this.flowGroup);
    this.rulerGroup = new THREE.Group();
    this.scene.add(this.rulerGroup);
    this.grid = new THREE.GridHelper(80, 80, 0x2a3240, 0x181d25);
    this.grid.position.y = -2.6;
    this.scene.add(this.grid);
    this.labels = document.createElement('div');
    this.labels.className = 'lbl-layer';
    el.appendChild(this.labels);
    this.labelList = [];
    this.last = performance.now();
    this.time = 0;
    this.spinAngle = 0;
    this.explodeT = 0;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-9, -9);
    this.hovered = null;
    r.domElement.addEventListener('pointermove', (e) => {
      const b = r.domElement.getBoundingClientRect();
      this.pointer.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
      this.pointerPx = [e.clientX - b.left, e.clientY - b.top];
    });
    r.domElement.addEventListener('pointerleave', () => { this.pointer.set(-9, -9); });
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
    const toggles = [
      ['flow', 'Airflow'], ['spin', 'Spin'], ['flex', 'Flex'], ['xray', 'X-ray'], ['explode', 'Explode parts'], ['labels', 'Labels'], ['open', 'Open blades'],
    ];
    for (const [k, label] of toggles) {
      const b = document.createElement('button');
      b.className = 'chip' + (this.opts[k] ? ' on' : '');
      b.textContent = label;
      b.dataset.k = k;
      b.onclick = () => { this.opts[k] = !this.opts[k]; b.classList.toggle('on', this.opts[k]); if (k === 'open' || k === 'xray') this.rebuild(); };
      t.appendChild(b);
    }
    const sl = document.createElement('label');
    sl.className = 'chip slider';
    sl.innerHTML = 'Thickness <input type="range" min="1" max="4" step="0.25" value="' + this.opts.thick + '">';
    sl.querySelector('input').oninput = (e) => { this.opts.thick = +e.target.value; this.rebuild(); };
    t.appendChild(sl);
    const views = [['whole', 'Whole arrow'], ['front', 'Front end'], ['rear', 'Fletching'], ['top', 'Top']];
    for (const [k, label] of views) {
      const b = document.createElement('button');
      b.className = 'chip view';
      b.textContent = label;
      b.onclick = () => this.view(k);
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
    if (this.R && Math.abs(was - this.camera.aspect) > 0.15 && !this.userMoved) this.view('whole');
  }

  fitDistance(width, height = 6) {
    const t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    return Math.max(width / (2 * t * Math.max(0.3, this.camera.aspect)), height / (2 * t));
  }

  view(k) {
    const L = this.L || 29;
    const c = this.camera, ctl = this.controls;
    const ex = this.opts.explode ? 4.5 : 0;
    if (k === 'whole') {
      const d = this.fitDistance(L + 4 + ex, 6);
      ctl.target.set(L / 2 + 0.6 + ex / 2, -0.5, 0);
      c.position.set(L / 2 + ex / 2 - d * 0.05, d * 0.2, d * 0.98);
    }
    if (k === 'front') { const d = this.fitDistance(5 + ex, 3); ctl.target.set(L + 0.6 + ex / 2, 0, 0); c.position.set(L + 0.6 + ex / 2 - d * 0.45, d * 0.3, d * 0.85); }
    if (k === 'rear') { const d = this.fitDistance(5.5 + ex * 0.6, 3); ctl.target.set(1.4 - ex * 0.3, 0, 0); c.position.set(1.4 - ex * 0.3 + d * 0.5, d * 0.3, d * 0.82); }
    if (k === 'top') { const d = this.fitDistance(L + 4, 6); ctl.target.set(L / 2 + 0.6, 0, 0); c.position.set(L / 2 + 0.6, d, 0.01); }
    ctl.update();
  }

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
    return new THREE.MeshStandardMaterial({ color: m.color, metalness: m.metalness, roughness: m.roughness, envMapIntensity: 1.0, ...extra });
  }

  addPart(geo, material, part, opts = {}) {
    const mesh = new THREE.Mesh(geo, material);
    mesh.userData = { part, dx: opts.dx || 0, fx: opts.fx, dy: opts.dy || 0 };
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
    this.labelList = [];
    const k = this.opts.thick;
    const L = R.L, x0 = R.B.x0, Lc = R.B.Lc;
    this.L = L;
    const od = R.sh.od, r = od / 2;
    const idr = Math.max(0.04, (R.sh.idIn || od * 0.7) / 2);
    const P = (key) => R.parts.find((p) => p.key === key);
    const info = (key, fallback) => { const p = P(key); return p ? { label: p.label, gr: p.gr } : { label: fallback, gr: 0 }; };
    const xray = this.opts.xray;

    // Shaft
    const segs = 160;
    const shaftGeo = new THREE.CylinderGeometry(r, r, Lc, 36, segs, true);
    shaftGeo.rotateZ(-Math.PI / 2);
    shaftGeo.translate(x0 + Lc / 2, 0, 0);
    const tex = carbonTexture();
    tex.repeat.set(6, Math.max(8, Lc * 4));
    const shaftMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: tex, metalness: 0.35, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.2, side: THREE.DoubleSide, transparent: xray, opacity: xray ? 0.22 : 1, depthWrite: !xray });
    this.shaft = this.addPart(shaftGeo, shaftMat, info('shaft', 'Shaft'));
    this.shaftBase = shaftGeo.attributes.position.array.slice();
    const inner = new THREE.CylinderGeometry(idr, idr, Lc, 28, 1, true);
    inner.rotateZ(-Math.PI / 2); inner.translate(x0 + Lc / 2, 0, 0);
    this.addPart(inner, new THREE.MeshStandardMaterial({ color: 0x0a0b0d, side: THREE.BackSide, roughness: 0.9, transparent: xray, opacity: xray ? 0.15 : 1 }), info('shaft', 'Shaft'), { fx: x0 + Lc / 2 });
    // end rings
    for (const xe of [x0, L]) {
      const ring = new THREE.RingGeometry(idr, r, 36);
      ring.rotateY(Math.PI / 2); ring.translate(xe, 0, 0);
      this.addPart(ring, new THREE.MeshStandardMaterial({ color: 0x2a2d33, side: THREE.DoubleSide, roughness: 0.6 }), info('shaft', 'Shaft'), { fx: xe });
    }

    // Wrap
    const wrapP = P('wrap');
    if (wrapP) {
      const wl = +st.rear.wrapLen || 4;
      const g = cyl(r * 1.015, wl, x0 + wl / 2, 36, true);
      const wt = wrapTexture(st.fletch.cock || '#ff6a13');
      wt.repeat.set(1, Math.max(1, wl / 1.5));
      this.addPart(g, new THREE.MeshStandardMaterial({ map: wt, roughness: 0.5, side: THREE.DoubleSide }), info('wrap', 'Wrap'), { fx: x0 + wl / 2 });
    }

    // Front components
    const f = st.front;
    const insP = P('insert');
    const insKind = insP ? insP.kind : 'none';
    const li = +f.insertLen || 0.6;
    const insMat = this.mat(insP?.mat || 'alu');
    if (insP) {
      if (insKind === 'insert' || insKind === 'weight') {
        const g = cyl(idr * 0.97, li, L - li / 2, 28);
        this.addPart(g, insMat, info('insert', 'Insert'), { dx: 2.4, fx: L - li / 2 });
        const lip = cyl(r * 1.0, 0.06, L + 0.03, 28);
        this.addPart(lip, insMat.clone(), info('insert', 'Insert'), { dx: 2.4, fx: L });
      } else if (insKind === 'halfout') {
        const gi = cyl(idr * 0.97, 0.5, L - 0.25, 28);
        this.addPart(gi, insMat, info('insert', 'Half-out'), { dx: 2.4, fx: L - 0.25 });
        const go = lathe([[r * 1.04, 0], [r * 1.04, 0.42], [r * 0.92, 0.48]], 32);
        go.translate(L, 0, 0);
        this.addPart(go, insMat.clone(), info('insert', 'Half-out'), { dx: 2.4, fx: L + 0.2 });
      } else if (insKind === 'outsert') {
        const sleeve = cyl(r * 1.12, 0.55, L - 0.275, 32);
        this.addPart(sleeve, insMat, info('insert', 'Outsert'), { dx: 2.4, fx: L - 0.27 });
        const cap = lathe([[r * 1.12, 0], [r * 1.05, 0.22], [r * 0.9, 0.26]], 32);
        cap.translate(L, 0, 0);
        this.addPart(cap, insMat.clone(), info('insert', 'Outsert'), { dx: 2.4, fx: L + 0.1 });
      }
    }
    const colP = P('collar');
    if (colP) this.addPart(cyl(r * 1.15, 0.22, L - 0.11, 32), this.mat('alu', { color: 0x9aa4b0 }), info('collar', 'Collar'), { dx: 1.6, fx: L - 0.1 });
    const footP = P('footer');
    if (footP) {
      const fl = +f.footerLen || 2;
      this.addPart(cyl(r * 1.11, fl, L - fl / 2, 32), this.mat(footP.label.toLowerCase().includes('carbon') ? 'carbon' : 'alu'), info('footer', 'Footer'), { dx: 1.2, fx: L - fl / 2 });
    }
    const wP = P('weight');
    if (wP) this.addPart(cyl(idr * 0.9, 0.3, L - li - 0.15, 24), this.mat('brass'), info('weight', 'Added weight'), { dx: 2.0, fx: L - li });

    // Point / broadhead
    this.buildPoint(R, st, r, info('point', 'Point'));

    // Nock
    this.buildNock(R, st, r, idr, x0, info('nock', 'Nock'));
    if (P('nockcollar')) this.addPart(cyl(r * 1.07, 0.18, x0 + 0.09, 28), this.mat('alu', { color: 0x7d8796 }), info('nockcollar', 'Nock collar'), { dx: -1.2, fx: x0 });
    if (P('bushing')) this.addPart(cyl(idr * 0.97, 0.3, x0 + 0.15, 24), this.mat('steel'), info('bushing', 'Bushing'), { dx: -1.6, fx: x0 });

    // Fletching
    this.buildVanes(R, st, r, info('vanes', 'Fletching'));

    this.root.scale.set(1, k, k);

    // Markers
    const yb = -(r * k) - 0.18;
    const bp = R.bp;
    const fulcrum = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.5, 4), new THREE.MeshStandardMaterial({ color: 0xff7a1a, metalness: 0.2, roughness: 0.4, emissive: 0x401800 }));
    fulcrum.position.set(bp, yb - 0.25, 0);
    this.markers.add(fulcrum);
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.7, 0.03), new THREE.MeshBasicMaterial({ color: 0x7c8799 }));
    tick.position.set(L / 2, yb - 0.3, 0);
    this.markers.add(tick);
    const bracketY = yb - 0.85;
    const bracket = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(L / 2, bracketY, 0), new THREE.Vector3(bp, bracketY, 0)]), new THREE.LineBasicMaterial({ color: 0xff9a4a }));
    this.markers.add(bracket);
    this.addLabel(new THREE.Vector3(bp, yb - 0.55, 0), `Balance point ${bp.toFixed(2)} in`, 'lbl-bp');
    this.addLabel(new THREE.Vector3(L / 2, yb - 0.75, 0), 'Center', 'lbl-c');
    this.addLabel(new THREE.Vector3((L / 2 + bp) / 2, bracketY - 0.25, 0), `FOC ${R.foc.toFixed(1)}%`, 'lbl-foc');
    if (R.stab) {
      const cpm = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshStandardMaterial({ color: 0x3ad1c2, emissive: 0x0c3a36 }));
      cpm.position.set(R.stab.cp, r * k + 0.42, 0);
      this.markers.add(cpm);
      this.addLabel(new THREE.Vector3(R.stab.cp, r * k + 0.75, 0), `Aero center ${R.stab.cp.toFixed(1)} in`, 'lbl-cp');
    }
    if (this.opts.flex && R.modes && R.modes.modes[0]) {
      for (const nx of R.modes.modes[0].nodes) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r * k + 0.08, 0.012, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffd34d }));
        ring.rotation.y = Math.PI / 2; ring.position.set(nx, 0, 0);
        this.markers.add(ring);
        this.addLabel(new THREE.Vector3(nx, r * k + 0.35, 0), 'Node', 'lbl-node');
      }
    }
    // Ruler
    const rl = L + 3;
    const rt = rulerTexture(rl);
    const ruler = new THREE.Mesh(new THREE.PlaneGeometry(rl, 0.7), new THREE.MeshBasicMaterial({ map: rt, transparent: true, opacity: 0.95, side: THREE.DoubleSide }));
    ruler.rotation.x = -Math.PI / 2.6;
    ruler.position.set(rl / 2, -2.1, 0.6);
    this.rulerGroup.add(ruler);
    this.addLabel(new THREE.Vector3(2.2, -2.1, 1.35), 'Ruler: inches from nock groove', 'lbl-r');

    // Flow particles
    this.setupFlow();
  }

  buildPoint(R, st, r, inf) {
    const L = R.L;
    const pt = R.pt;
    const steel = this.mat('steel');
    const dx = 4.2;
    if (pt.cat === 'field') {
      const len = pt.id === 'target' ? 0.55 : 0.85;
      const sh = pt.id === 'target' ? 0.22 : 0.33;
      const prof = [];
      prof.push([r * 0.98, 0]);
      prof.push([r * 1.0, 0.02]);
      prof.push([r * 1.0, sh]);
      for (let i = 1; i <= 16; i++) {
        const t = i / 16;
        prof.push([r * Math.sqrt(Math.max(0, 1 - Math.pow(t, 1.5))), sh + (len - sh) * t]);
      }
      const g = lathe(prof, 40);
      g.translate(L + 0.06, 0, 0);
      this.addPart(g, steel, inf, { dx, fx: L + 0.3 });
      return;
    }
    if (pt.cat === 'blunt') {
      const br = Math.max(r * 1.1, (+st.front.cut || 0.5) / 2);
      const g = lathe([[r, 0], [br, 0.18], [br, 0.78], [br * 0.85, 0.85], [0.001, 0.86]], 36);
      g.translate(L, 0, 0);
      this.addPart(g, new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.85 }), inf, { dx, fx: L + 0.4 });
      return;
    }
    const rf = Math.max(r, 0.15);
    if (pt.cat === 'judo') {
      const g = lathe([[r, 0], [rf, 0.15], [rf, 0.7], [rf * 0.6, 0.95], [0.001, 1.05]], 32);
      g.translate(L, 0, 0);
      this.addPart(g, steel, inf, { dx, fx: L + 0.5 });
      for (let i = 0; i < 4; i++) {
        const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(L + 0.75, rf * 0.8, 0), new THREE.Vector3(L + 0.55, 0.32, 0), new THREE.Vector3(L + 0.25, 0.46, 0), new THREE.Vector3(L + 0.05, 0.5, 0)]);
        const tg = new THREE.TubeGeometry(curve, 20, 0.018, 6, false);
        const m = this.addPart(tg, steel.clone(), inf, { dx, fx: L + 0.4 });
        m.rotation.x = (i * Math.PI) / 2;
      }
      return;
    }
    // broadheads: ferrule
    const len = pt.len;
    const tipStart = len * 0.82;
    const fer = lathe([[r * 0.98, 0], [rf, 0.05], [rf, 0.28], [rf * 0.92, 0.32], [rf * 0.7, tipStart * 0.7], [rf * 0.5, tipStart], [0.002, len]], 32);
    fer.translate(L, 0, 0);
    this.addPart(fer, this.mat('steel', { color: 0x6f757e }), inf, { dx, fx: L + len / 2 });
    const cut = +st.front.cut || pt.cut || 1;
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xd7dbe0, metalness: 1.0, roughness: 0.18, side: THREE.DoubleSide });
    const addBlade = (shapePts, angle, thick = 0.028, radial0 = rf * 0.55) => {
      const sh = new THREE.Shape();
      sh.moveTo(shapePts[0][0], shapePts[0][1]);
      for (let i = 1; i < shapePts.length; i++) sh.lineTo(shapePts[i][0], shapePts[i][1]);
      sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false });
      g.translate(L, radial0, -thick / 2);
      const m = this.addPart(g, bladeMat.clone(), inf, { dx, fx: L + len / 2 });
      m.rotation.x = angle;
      return m;
    };
    if (pt.cat === 'fixed') {
      const n = pt.blades;
      const hb = Math.max(0.08, cut / 2 - rf * 0.55);
      const b0 = 0.3, bl = pt.bladeLen || 1.2;
      const tipX = Math.min(len, b0 + bl + 0.05);
      const shape = pt.id === 'singlebevel'
        ? [[b0, 0], [b0, hb * 0.95], [b0 + bl * 0.75, hb * 0.82], [tipX, 0.0]]
        : [[b0, 0], [b0, hb], [b0 + 0.14, hb], [tipX, 0.0]];
      for (let i = 0; i < n; i++) {
        const isBleeder = n === 4 && i % 2 === 1;
        const pts = isBleeder ? shape.map(([x, y]) => [x * 0.95, y * 0.55]) : shape;
        addBlade(pts, (i * 2 * Math.PI) / n + Math.PI / 2);
      }
      if (pt.id === 'hybrid') {
        const mc = (pt.mechCut || 1.75) / 2;
        const open = this.opts.open;
        for (let i = 0; i < 2; i++) {
          const pts = open ? [[0.35, 0], [0.5, 0.06], [0.2, mc - rf * 0.55], [0.12, mc - rf * 0.55 - 0.04]] : [[0.35, 0], [1.1, 0.05], [1.1, 0.0]];
          addBlade(pts, i * Math.PI, 0.03);
        }
      }
      return;
    }
    if (pt.cat === 'mech') {
      const open = this.opts.open;
      const mc = cut / 2;
      for (let i = 0; i < 2; i++) {
        const pts = open
          ? (pt.id === 'mechrear' ? [[0.45, 0], [0.62, 0.05], [0.18, mc - rf * 0.55], [0.08, mc - rf * 0.55 - 0.05]] : [[0.9, 0], [1.05, 0.06], [0.35, mc - rf * 0.55], [0.25, mc - rf * 0.55 - 0.05]])
          : [[0.3, 0], [1.25, 0.07], [1.3, 0.02], [0.32, 0.0]];
        addBlade(pts, i * Math.PI + Math.PI / 2, 0.03);
      }
    }
  }

  buildNock(R, st, r, idr, x0, inf) {
    const nk = R.B.nock;
    const color = new THREE.Color(st.fletch.cock || '#ff6a13');
    const lighted = nk.kind === 'lighted';
    const nm = new THREE.MeshPhysicalMaterial({ color: lighted ? 0xff3b3b : color, roughness: 0.35, metalness: 0, transmission: lighted ? 0.4 : 0, transparent: lighted, opacity: lighted ? 0.85 : 1, emissive: lighted ? 0xff1f1f : 0x000000, emissiveIntensity: lighted ? 1.4 : 0 });
    const dx = -2.6;
    const fx = 0.1;
    if (nk.kind === 'pin') {
      this.addPart(cyl(0.045, 0.32, x0 - 0.16, 16), this.mat('steel'), inf, { dx, fx });
    }
    const body = cyl(r * 0.98, Math.max(0.05, x0), x0 / 2, 32);
    this.addPart(body, nm, inf, { dx, fx });
    const shankLen = lighted ? 1.0 : 0.35;
    this.addPart(cyl(idr * 0.95, shankLen, x0 + shankLen / 2, 20), nm.clone(), inf, { dx, fx });
    const gap = 0.11, w = Math.max(0.02, r * 0.98 - gap / 2), depth = 0.2;
    if (nk.kind !== 'xbow') {
      for (const sgn of [-1, 1]) {
        const g = new THREE.BoxGeometry(depth, r * 1.9, w);
        g.translate(-depth / 2, 0, sgn * (gap / 2 + w / 2));
        this.addPart(g, nm.clone(), inf, { dx, fx });
      }
    } else {
      const g = cyl(r * 0.98, 0.12, -0.06, 32);
      this.addPart(g, nm.clone(), inf, { dx, fx });
    }
    if (lighted) {
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xff3030, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.scale.set(0.9, 0.9, 0.9);
      glow.position.set(-0.15, 0, 0);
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
    const thick = mat === 'feather' ? 0.012 : mat === 'spin' ? 0.008 : 0.024;
    const hel = ((+fl.helical || 0) * Math.PI) / 180;
    const off = ((+fl.offset || 0) * Math.PI) / 180;
    const shape = new THREE.Shape();
    shape.moveTo(prof[0][0] * len, prof[0][1] * h);
    for (let i = 1; i < prof.length; i++) shape.lineTo(prof[i][0] * len, prof[i][1] * h);
    shape.closePath();
    for (let i = 0; i < n; i++) {
      const base = (i * 2 * Math.PI) / n + Math.PI / 2;
      const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 6, steps: 1 });
      // subdivide feel: modify vertices to wrap around the shaft with offset / helical
      const pos = g.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const s = pos.getX(v), y = pos.getY(v), z = pos.getZ(v) - thick / 2;
        const rho = r * 0.98 + y;
        let phi = base + ((s - len / 2) * Math.tan(hel)) / r + ((s - len / 2) * Math.tan(off)) / rho;
        let zt = z;
        if (mat === 'spin') zt += 0.12 * Math.pow(y / h, 2);
        const cy = Math.cos(phi), sy = Math.sin(phi);
        pos.setXYZ(v, dist + s, rho * cy - zt * sy, rho * sy + zt * cy);
      }
      g.computeVertexNormals();
      const color = i === 0 ? (fl.cock || '#ff6a13') : (fl.color || '#f4f4f0');
      const m = new THREE.MeshStandardMaterial({ color, roughness: mat === 'feather' ? 0.95 : 0.5, metalness: 0, side: THREE.DoubleSide, transparent: mat !== 'vane', opacity: mat === 'feather' ? 0.96 : mat === 'spin' ? 0.85 : 1 });
      this.addPart(g, m, inf, { dx: -0.8, fx: dist + len / 2 });
    }
  }

  addLabel(pos, text, cls = '') {
    const d = document.createElement('div');
    d.className = 'lbl ' + cls;
    d.textContent = text;
    this.labels.appendChild(d);
    this.labelList.push({ pos, el: d });
  }

  setupFlow() {
    if (this.flow) { this.flowGroup.remove(this.flow); this.flow.geometry.dispose(); this.flow.material.dispose(); this.flow = null; }
    const R = this.R;
    const N = 1600;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.PointsMaterial({ size: 0.03, vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending });
    this.flow = new THREE.Points(g, m);
    this.flowGroup.add(this.flow);
    const L = R.L;
    const xMax = L + (R.pt.len || 0.8) + 3, xMin = -6;
    this.flowState = { N, xs: new Float32Array(N), r0: new Float32Array(N), th: new Float32Array(N), xMin, xMax };
    for (let i = 0; i < N; i++) {
      this.flowState.xs[i] = xMin + Math.random() * (xMax - xMin);
      this.flowState.r0[i] = Math.pow(Math.random(), 1.6) * 1.4;
      this.flowState.th[i] = Math.random() * Math.PI * 2;
    }
  }

  bodyRadius(x) {
    const R = this.R;
    const r = (R.sh.od / 2) * this.opts.thick;
    const L = R.L, tipLen = R.pt.len || 0.8;
    if (x > L + tipLen) return 0;
    if (x > L) { const t = (x - L) / tipLen; return r * Math.sqrt(Math.max(0, 1 - t * t)); }
    if (x >= -0.2) return r;
    return 0;
  }

  updateFlow(dt) {
    const fs = this.flowState;
    if (!fs || !this.flow) return;
    this.flow.visible = this.opts.flow;
    if (!this.opts.flow) return;
    const R = this.R;
    const k = this.opts.thick;
    const pos = this.flow.geometry.attributes.position.array;
    const col = this.flow.geometry.attributes.color.array;
    const U = 9;
    const fl = this.st.fletch;
    const vFront = +fl.dist + +fl.len;
    const vRad = (R.sh.od / 2 + +fl.h * 1.6) * k;
    const swirl = this.opts.spin ? (R.spin ? Math.min(9, R.spin.ang * 1.2) : 2) : 0;
    const L = R.L, tip = L + (R.pt.len || 0.8);
    const delta = 0.35 * k;
    for (let i = 0; i < fs.N; i++) {
      let x = fs.xs[i];
      const rb = this.bodyRadius(x);
      const r0 = fs.r0[i];
      let rr = Math.sqrt(r0 * r0 + rb * rb);
      // boundary layer grows from the tip
      const blT = Math.max(0.02, delta * Math.min(1, Math.max(0, tip - x) / L) + 0.02);
      const gap = rr - rb;
      let u = U;
      if (rb > 0 && gap < blT) u = U * Math.pow(Math.max(0.02, gap / blT), 1 / 7);
      let hot = 0;
      if (x > tip - 0.05 && x < tip + 0.9 && r0 < 0.18) { u *= 0.55 + 0.45 * Math.min(1, (x - tip + 0.05) / 0.95); hot = 1 - Math.min(1, (x - tip + 0.05) / 0.95); }
      if (x < -0.2) {
        const wake = Math.max(0, 1 - r0 / 0.6);
        u *= 1 - 0.45 * wake * Math.exp((x + 0.2) / 3);
        fs.r0[i] += (Math.random() - 0.5) * 0.02 * wake;
      }
      if (x < vFront + 0.2 && x > -4 && rr < vRad) fs.th[i] += swirl * dt * (1 - rr / vRad);
      x -= u * dt;
      if (x < fs.xMin) { x = fs.xMax; fs.r0[i] = Math.pow(Math.random(), 1.6) * 1.4; fs.th[i] = Math.random() * Math.PI * 2; }
      fs.xs[i] = x;
      const th = fs.th[i];
      pos[i * 3] = x; pos[i * 3 + 1] = rr * Math.cos(th); pos[i * 3 + 2] = rr * Math.sin(th);
      const sp = u / U;
      let cr = 0.15 + 0.85 * sp * sp, cg = 0.35 + 0.6 * sp, cb = 1.0;
      if (hot > 0) { cr = cr * (1 - hot) + 1.0 * hot; cg = cg * (1 - hot) + 0.45 * hot; cb = cb * (1 - hot) + 0.1 * hot; }
      col[i * 3] = cr * 0.8; col[i * 3 + 1] = cg * 0.8; col[i * 3 + 2] = cb * 0.8;
    }
    this.flow.geometry.attributes.position.needsUpdate = true;
    this.flow.geometry.attributes.color.needsUpdate = true;
  }

  frame() {
    if (!this.ok) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    const R = this.R;
    if (R) {
      // spin
      if (this.opts.spin && R.spin) {
        const rpm = R.spin.rpmAt(R.v0);
        this.spinAngle += ((rpm / 60) * 2 * Math.PI * dt) / 140;
      }
      this.root.rotation.x = this.spinAngle;
      // explode
      const target = this.opts.explode ? 1 : 0;
      this.explodeT += (target - this.explodeT) * Math.min(1, dt * 5);
      // flex
      const mode = R.modes && R.modes.modes[0];
      const amp = this.opts.flex && mode ? 0.45 * Math.sin(this.time * 2 * Math.PI * 0.9) : 0;
      const wAt = (x) => {
        if (!mode) return 0;
        const sh = mode.shape;
        if (x <= sh[0].x) return sh[0].w;
        if (x >= sh[sh.length - 1].x) return sh[sh.length - 1].w;
        for (let i = 1; i < sh.length; i++) if (sh[i].x >= x) { const a = sh[i - 1], b = sh[i]; return a.w + ((x - a.x) / (b.x - a.x)) * (b.w - a.w); }
        return 0;
      };
      for (const c of this.root.children) {
        const ud = c.userData;
        if (c === this.shaft) continue;
        c.position.x = (ud.dx || 0) * this.explodeT;
        c.position.y = ud.fx != null ? (wAt(ud.fx) * amp) / this.opts.thick : 0;
      }
      if (this.shaft) {
        const p = this.shaft.geometry.attributes.position;
        const base = this.shaftBase;
        for (let v = 0; v < p.count; v++) {
          const x = base[v * 3];
          p.array[v * 3 + 1] = base[v * 3 + 1] + (amp ? (wAt(x) * amp) / this.opts.thick : 0);
        }
        p.needsUpdate = true;
      }
      this.updateFlow(dt);
      // hover
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.root.children, false);
      const hit = hits.length ? hits[0].object : null;
      if (hit !== this.hovered) {
        if (this.hovered && this.hovered.material && this.hovered.material.emissive && !this.hovered.userData.glow) this.hovered.material.emissive.setHex(this.hovered.userData.e0 || 0);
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
    // labels
    const w = this.el.clientWidth, h = this.el.clientHeight;
    const v = new THREE.Vector3();
    for (const L of this.labelList) {
      L.el.style.display = this.opts.labels ? 'block' : 'none';
      if (!this.opts.labels) continue;
      v.copy(L.pos).project(this.camera);
      if (v.z > 1 || v.z < -1) { L.el.style.display = 'none'; continue; }
      L.el.style.transform = `translate(-50%, -50%) translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`;
    }
  }

  snapshot() {
    if (!this.ok) return null;
    return this.renderer.domElement.toDataURL('image/png');
  }
}
