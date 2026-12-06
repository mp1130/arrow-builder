// Run: node tests/physics.test.js
import assert from 'node:assert/strict';
import { compute, dragAreas, air, applyPointType } from '../js/physics.js';
import { DEFAULT_STATE, POINT_TYPES, PURPOSES, BOW_TYPES } from '../js/data.js';
import { buildGauges } from '../js/gauges.js';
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

ok('every real broadhead and point computes', () => {
  for (const p of POINT_TYPES) {
    const st = clone(DEFAULT_STATE);
    applyPointType(st, p.id);
    if (p.weights) assert.ok(p.weights.includes(+st.front.pointGr), `${p.id} weight comes from its list`);
    assert.equal(st.front.headLen, p.len);
    const R = compute(st);
    for (const k of ['total', 'foc', 'v0', 'ke']) assert.ok(isFinite(R[k]), `${p.id} ${k}`);
    assert.ok(R.stab.ratio > 0 && R.stab.ratio < 1.5, `${p.id} steering ${R.stab.ratio}`);
  }
});

ok('blades over the shaft steer less than the same head out front', () => {
  const st = clone(DEFAULT_STATE);
  applyPointType(st, 'qad_exodus');
  const over = compute(st).stab.ratio;
  const geo = POINT_TYPES.find((p) => p.id === 'qad_exodus');
  const b0 = geo.b0; geo.b0 = 0.3;
  const front = compute(st).stab.ratio;
  geo.b0 = b0;
  assert.ok(over < front);
});

ok('sweet spot gauges build for every bow type and use', () => {
  for (const bt of BOW_TYPES) for (const P of PURPOSES) {
    const st = clone(DEFAULT_STATE);
    st.bow.type = bt.id; st.purpose = P.id;
    if (bt.trad) { st.bow.release = 'fingers'; st.bow.drawWeight = 50; }
    if (bt.xbow) { st.arrow.shaftId = 'e_9mm'; st.arrow.spine = 0; st.arrow.length = 20; st.bow.drawWeight = 150; }
    const R = compute(st);
    const G = buildGauges(R, st);
    assert.equal(G.list.length, 8, `${bt.id} ${P.id}`);
    for (const g of G.list) assert.ok(['gold', 'good', 'warn', 'bad', 'info'].includes(g.status), `${g.id} status`);
  }
});

ok('spine gold zone is tighter off the fingers than with a release', () => {
  const st = clone(DEFAULT_STATE);
  const a = buildGauges(compute(st), st).Z.spine;
  st.bow.type = 'recurve'; st.bow.release = 'fingers';
  const b = buildGauges(compute(st), st).Z.spine;
  assert.ok(b.gold[1] - b.gold[0] < a.gold[1] - a.gold[0] + 1e-9);
});

console.log(`\n${pass} checks passed`);
