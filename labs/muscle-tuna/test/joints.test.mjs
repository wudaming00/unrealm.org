import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MuscleFish, NJ } from '../creature.js';
import { JOINTS, clearance, resistance } from '../joints.js';
import { createSwimmer, Pursuit, STEP } from '../pursuit.js';

test('the inner side closes, the outer side opens and the faces stay separated at the stop', () => {
  assert.equal(JOINTS.length, NJ);
  for (const j of JOINTS) {
    assert.equal(clearance(j, 0, 1), j.gap);
    assert.ok(clearance(j, j.max, 1) > j.gap);
    assert.ok(clearance(j, j.max, -1) < j.gap);
    assert.ok(clearance(j, j.max, -1) > 0);
    assert.equal(clearance(j, j.max, -1), clearance(j, -j.max, 1));
    assert.ok(Math.abs(clearance(j, j.max, -1) / Math.cos(j.max / 2) - j.gap * 0.1) < 1e-12);
  }
  assert.ok(JOINTS[0].max < JOINTS[10].max && JOINTS[10].max < JOINTS[11].max);
});

test('passive resistance is symmetric, continuous at onset and stiffer near the limit', () => {
  for (const j of JOINTS) {
    const r = (q, v = 0) => resistance(j, q, v, 100, Infinity);
    const q = 0.8 * j.max, d = 1e-6;
    assert.equal(r(j.onset).tangent, 0);
    assert.ok(Math.abs(r(j.onset + d).torque) < 1e-9);
    assert.ok(r(q).tangent > 0 && r(q).tangent < r(j.max).tangent);
    const numeric = (r(q - d).torque - r(q + d).torque) / (2 * d);
    assert.ok(Math.abs(numeric / r(q).tangent - 1) < 1e-7);
    assert.equal(r(q, 2).torque, -r(-q, -2).torque);
    assert.ok(r(q, 2).torque < r(q).torque && r(q).torque < 0);
    assert.equal(r(q, -2).damping, 0);
  }
});

test('a rapid one-step load is shared by the chain and releases on unloading', () => {
  const fish = new MuscleFish({ finControl: false });
  fish.push(13, 0, 50000, STEP);
  fish.step(STEP, 0, 0);
  assert.ok(fish.impulses.some(v => v !== 0));
  assert.ok(Math.abs(fish.om[11]) > 0);
  for (let i = 0; i < 2000; i++) fish.step(STEP, 0, 0);
  assert.ok(fish.impulses.every(v => v === 0));
  for (let j = 0; j < NJ; j++) assert.ok(Math.abs(fish.th[j + 1] - fish.th[j]) < 0.01);
});

test('alternating fourfold pushes never invert joint spaces, then pursuit resumes', t => {
  const f = createSwimmer(), w = new Pursuit(f);
  let stops = 0, peak = 0;
  for (let i = 0; i < 30 / STEP; i++) {
    if (i % 300 === 0) {
      for (let n = 0; n < 4; n++) f.poke((i / 300) % 14, i % 600 ? 1 : -1);
    }
    w.step(STEP);
    for (let j = 0; j < NJ; j++) {
      const q = Math.abs(f.th[j + 1] - f.th[j]);
      assert.ok(q <= JOINTS[j].max + 1e-8);
      assert.ok(clearance(JOINTS[j], q, -1) > 0);
      if (f.impulses[j]) stops++;
      if (j === NJ - 1) peak = Math.max(peak, q);
    }
  }
  assert.ok(stops > 0);
  const before = w.count;
  for (let i = 0; i < 30 / STEP; i++) w.step(STEP);
  assert.ok(w.count > before);
  t.diagnostic('peak at tail base ' + (peak * 180 / Math.PI).toFixed(2) + ' degrees');
});
