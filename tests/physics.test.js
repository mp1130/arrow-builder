// Run: node tests/physics.test.js
import assert from 'node:assert/strict';
import { compute, dragAreas, air } from '../js/physics.js';
import { DEFAULT_STATE } from '../js/data.js';
import { prepare, runShots, groupStats, DEFAULT_SIM } from '../js/sim.js';
import { optimize } from '../js/optimizer.js';

const clone = (o) => JSON.parse(JSON.stringify(o));
let pass = 0;
const ok = (name, fn) => { fn(); pass++; console.log('ok  ', name); };

ok('default build adds up', () => {
  const R = compute(clone(DEFAULT_STATE));
  const sum = R.parts.reduce((a, p) => a + p.gr, 0);
  assert.ok(Math.abs(sum - R.total) < 1e-9);
  assert.ok(R.foc > 5 && R.foc < 25);
  assert.ok(R.spine.ratio > 0.8 && R.spine.ratio < 1.2);
});

ok('speed rules of thumb (compound)', () => {
  const st = clone(DEFAULT_STATE);
  st.front.pointType = 'field'; st.front.pointGr = 100;
  const a = compute(st, { quick: true });
  st.bow.drawLength -= 1; const b = compute(st, { quick: true });
  assert.ok(a.v0 - b.v0 > 7 && a.v0 - b.v0 < 12, 'about 10 fps per inch');
  st.bow.drawLength += 1; st.bow.drawWeight -= 5; const c = compute(st, { quick: true });
  assert.ok(a.v0 - c.v0 > 7 && a.v0 - c.v0 < 13, 'about 2 fps per pound');
});

ok('drag model matches 50 yd chronograph tests', () => {
  const A = air(500, 60);
  const fly = (od, gr, v0, vane) => {
    const geo = { odIn: od, LcIn: 28.5, pointCat: 'field', pointDiaIn: od, cutIn: 0, blades: 0, bladeLenIn: 0, vane };
    let u = v0 * 0.3048, x = 0; const m = gr * 6.479891e-5;
    while (x < 50 * 0.9144) { const d = dragAreas(geo, u, A.nu); u -= (0.5 * A.rho * d.total * u * u / m) * 0.001; x += u * 0.001; }
    return u / 0.3048;
  };
  const tac = { n: 3, len: 2.75, h: 0.42, mat: 'vane', areaFactor: 0.6, angle: 2 };
  const blz = { n: 3, len: 2.0, h: 0.55, mat: 'vane', areaFactor: 0.6, angle: 2 };
  assert.ok(Math.abs(fly(0.282, 440, 274.3, tac) - 249.4) < 3);
  assert.ok(Math.abs(fly(0.236, 475.6, 264.1, tac) - 244.8) < 3);
  assert.ok(Math.abs(fly(0.236, 475.6, 264.1, blz) - 241.4) < 3);
});

ok('heavier point needs stiffer spine', () => {
  const st = clone(DEFAULT_STATE);
  const a = compute(st, { quick: true });
  st.front.pointGr += 50; const b = compute(st, { quick: true });
  assert.ok(b.spine.req.defl < a.spine.req.defl);
});

ok('simulator: broadheads with poor tune open the group', () => {
  const st = clone(DEFAULT_STATE);
  const R = compute(st);
  const good = { ...DEFAULT_SIM, tune: 'perfect', sightIn: 'field' };
  const poor = { ...DEFAULT_SIM, tune: 'poor', sightIn: 'field' };
  const g1 = groupStats(runShots(R, good, prepare(R, good)));
  const g2 = groupStats(runShots(R, poor, prepare(R, poor)));
  assert.ok(g2.meanRadius > g1.meanRadius);
});

ok('optimizer returns spine legal builds', () => {
  const { results } = optimize(clone(DEFAULT_STATE), {});
  assert.ok(results.length > 3);
  for (const r of results) assert.ok(r.R.spine.ratio > 0.8 && r.R.spine.ratio < 1.16);
});

console.log(`\n${pass} checks passed`);
