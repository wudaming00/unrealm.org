import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MuscleFish, TUNED, waterForce } from '../creature.js';
import { bindBones } from '../bind.js';
import { FINLETS, FinControl } from '../fins.js';
import { loadRig, requiresModel } from './rig.mjs';

test('a shared tendon can go slack and restores the combined excursion of the two hinges', () => {
  const s = new FinControl(), act = new Float64Array(22);
  const bend = (peduncle, ray) => s.step(0.002, 0, 0, 0, act, ray, peduncle);
  bend(0, 0);
  assert.equal(s.tensionL + s.tensionR, 0);
  for (const sign of [-1, 1]) {
    bend(sign * 0.2, 0);
    assert.equal(Math.min(s.tensionL, s.tensionR), 0);
    for (const j of [11, 12]) assert.ok(sign * s.torque(j) < 0);
    assert.equal(s.torque(10), 0);
  }
  // Equal and opposite length changes, then bilateral co-contraction.
  bend(0.1, -0.4);
  assert.ok(s.tensionL + s.tensionR < 1e-10);
  act.fill(1);
  bend(0, 0);
  assert.ok(s.tensionL > 0 && s.tensionL === s.tensionR);
  bend(0.2, 0);
  assert.ok(s.tensionL > s.tensionR && s.tensionR > 0);
  assert.ok(s.torque(11) < 0 && s.tendonL === 1);
});

test('trunk lift and yaw transfer power without creating it, even in reverse flow', () => {
  const noYaw = { ...TUNED, cYaw: 0 };
  for (const vt of [-2, 0, 0.003, 2]) for (const vn of [-1, 0, 1]) for (const omega of [-3, 0, 3]) {
    const flow = p => waterForce(p, 4, 0.25, 0.18, 0.095, vt, vn, null, omega);
    const [fn, , ft, yaw] = flow(TUNED), [, , drag] = flow(noYaw);
    assert.ok(fn * vn + ft * vt + yaw * omega <= 1e-10);
    assert.ok(Math.abs((ft - drag) * vt + yaw * omega) < 1e-10);
    if (vn && vt) assert.ok(yaw * vn * vt < 0);
  }
});

test('paired fins and tendons mirror each other and change the hydrodynamic forces', () => {
  const [left, right] = [1, -1].map(side => {
    const s = new FinControl(), act = new Float64Array(22);
    act[side > 0 ? 20 : 21] = 1;
    for (let i = 0; i < 100; i++) s.step(0.002, 2, 1, side, act, 0.1 * side);
    return s;
  });
  assert.ok(left.left > left.right);
  assert.equal(left.left, right.right);
  assert.equal(left.cup, -right.cup);
  for (const j of [11, 12]) {
    assert.ok(left.torque(j) < 0);
    assert.equal(left.torque(j), -right.torque(j));
  }
  const flow = (k, s, vn = 0.25) => waterForce(TUNED, k, 0.15, 0.08, 0.095, 2.1, vn, s);
  // Isolate differential pectoral drag in straight flow. In a crossflow the
  // trunk adds its own yaw, so a mirror image also reverses the normal velocity.
  assert.ok(flow(1, left, 0)[3] > 0);
  assert.equal(flow(1, left, 0)[3], -flow(1, right, 0)[3]);
  assert.equal(flow(1, left)[3], -flow(1, right, -0.25)[3]);
  assert.ok(flow(1, left)[3] > flow(1, null)[3] && flow(1, null)[3] > flow(1, right)[3]);
  for (const k of [1, 3, 7, 13]) assert.notEqual(flow(k, left)[0], flow(k, null)[0]);
});

test('each finlet combines local muscle feedback with the local flow', () => {
  const s = new FinControl(), act = new Float64Array(22);
  act[20] = 0.9;
  s.step(0.002, 2, 1, 0, act, 0);
  assert.equal(s.finlets.length, 17);
  assert.equal(new Set(s.finlets).size, 17);
  for (const [i, { k }] of FINLETS.entries()) {
    const { angle } = s.finlets[i];
    if (k === 11) assert.ok(angle < 0);
    else assert.equal(angle, 0);
  }
  s.senseFlow(8, 1, 1, 0.1);
  s.step(0.002, 2, 1, 0, act, 0);
  assert.ok(s.finlets[0].angle > 0 && s.finlets[1].angle === 0);
  assert.ok(s.sideArea(11) > 0);
});

test('fin feedback changes the trajectory, and can be toggled without teleporting', () => {
  const a = new MuscleFish(), b = new MuscleFish({ finControl: false });
  for (let i = 0; i < 3000; i++) {
    for (const f of [a, b]) f.step(0.002, 1, i >= 1500 ? 0.65 : 0);
  }
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 0.005);
  const state = f => [f.time, f.x, f.y, f.vx, f.vy, ...f.th, ...f.om, ...f.act];
  const before = state(a);
  a.setFinControl(false);
  assert.equal(a.fins, null);
  a.setFinControl(true);
  assert.equal(a.fins.fan, 0);
  assert.deepEqual(state(a), before);
  b.reset();
  assert.equal(b.fins, null);
});

test('v3 fin joints respond, return to rest and never accumulate rotations', requiresModel, () => {
  const root = loadRig(), apply = bindBones(root), fish = new MuscleFish();
  const fins = [], rest = new Map(), moved = new Set();
  root.traverse(o => {
    if (!o.isBone) return;
    if (/^(pec|pelv|dor|sd|an|f[ud]\d)/.test(o.name)) fins.push(o);
    rest.set(o, o.quaternion.clone().normalize());
  });
  const tail = ['cauU', 'cauM', 'cauD'].map(n => root.getObjectByName(n));
  const delta = o => rest.get(o).angleTo(o.quaternion.clone().normalize());
  assert.equal(fins.length, 64);
  let spread = 0;
  for (let i = 0; i < 2400; i++) {
    fish.step(0.002, 1, i < 800 ? 0 : i < 1600 ? 1 : -1);
    if (i % 20) continue;
    apply(fish);
    for (const o of fins) if (delta(o) > 1e-4) moved.add(o.name);
    const angles = tail.map(delta);
    assert.ok(Math.abs(angles[1] - Math.abs(fish.th[13] - fish.th[12])) < 1e-6);
    spread = Math.max(spread, Math.max(...angles) - Math.min(...angles));
  }
  assert.equal(moved.size, fins.length);
  assert.ok(spread > 0.02);
  apply(fish);
  const pose = fins.map(o => o.quaternion.toArray());
  apply(fish);
  assert.deepEqual(fins.map(o => o.quaternion.toArray()), pose);
  // Check the yaw component in model coordinates at the physical stop, without fan spread.
  fish.th[13] = fish.th[12] + fish.joints[12].max;
  fish.fins.fan = 0.5;
  fish.fins.cup = -0.12;
  apply(fish);
  for (const o of tail) assert.ok(delta(o) <= fish.joints[12].max + 1e-6);
  fish.setFinControl(false);
  apply(fish);
  for (const o of fins) assert.ok(delta(o) < 1e-6, o.name);
  for (const o of tail) assert.ok(Math.abs(delta(o) - Math.abs(fish.th[13] - fish.th[12])) < 1e-6);
});
