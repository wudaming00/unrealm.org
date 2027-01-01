import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { bindBones } from '../bind.js';
import { createSwimmer, Pursuit, STEP } from '../pursuit.js';
import { finTip, tailAngles } from '../tail.js';
import { tailView } from '../tail-view.js';
import { loadRig, requiresModel } from './rig.mjs';

const deg = 180 / Math.PI, fps = 60;
const mean = values => values.reduce((a, b) => a + b, 0) / values.length;

test('external angles use the intended spans and wrap at the change of heading through π', () => {
  const f = createSwimmer();
  f.setFinControl(false);
  for (const side of [1, -1]) {
    f.th.fill(side * (Math.PI - 0.1));
    for (let i = 6; i < f.th.length; i++) f.th[i] += side * 0.12;
    for (let i = 12; i < f.th.length; i++) f.th[i] += side * 0.2;
    f.pose();
    const a = tailAngles(f);
    assert.ok(Math.abs(a.peduncle - side * 0.32) < 1e-9);
    assert.ok(Math.abs(a.fin - side * 0.2) < 1e-9);
  }
});

test('overhead measurement preserves both signed angles in portrait and landscape', () => {
  const fish = createSwimmer(), world = new Pursuit(fish);
  const draw = tailView({ querySelector: () => ({ setAttribute() {} }) });
  for (let i = 0; i < 8 / STEP; i++) {
    world.step(STEP);
    if (i % 50) continue;
    const a = tailAngles(fish);
    for (const [w, h] of [[320, 520], [1240, 480]]) for (const mode of ['peduncle', 'fin']) {
      const cam = draw(w, h, a, mode);
      const point = ([x, y], z = 0) => {
        const p = new Vector3(x, z, -y).project(cam);
        assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1);
        return [p.x * w, p.y * h];
      };
      const bearing = ([x, y], [u, v]) => Math.atan2(y - v, x - u);
      const front = bearing(point(a.nose), point(a.mid)), aft = bearing(point(a.mid), point(a.base));
      assert.ok(Math.abs(front) < 1e-9);
      const tip = mode === 'peduncle' ? point(a.upper, 0.38) : point(a.middle);
      const angle = bearing(point(a.base), tip) - (mode === 'peduncle' ? front : aft);
      assert.ok(Math.abs(angle - a[mode]) < 1e-9);
    }
  }
});

// Sample the nearest physics tick to each video frame, without assuming 500/60 is integral.
function record(seconds, turn = 0, skip = 0) {
  const f = createSwimmer(), world = new Pursuit(f), frames = [], peaks = Array(12).fill(0);
  let stops = 0, next = skip * fps + 1, total = 0, rear = 0, forePeak = 0, rootPeak = 0;
  for (let i = 1; i <= Math.round(seconds / STEP); i++) {
    if (turn === 'hunt') world.step(STEP);
    else f.step(STEP, 1, typeof turn === 'function' ? turn((i - 1) * STEP) : turn);
    if (f.impulses.some(v => v !== 0)) stops++;
    rootPeak = Math.max(rootPeak, Math.abs(f.th[13] - f.th[12]) * deg);
    if (i !== Math.round(next / fps / STEP)) continue;
    next++;
    // Accumulate unsigned inter-segment angles, excluding the caudal rays.
    let fore = 0;
    for (let j = 0; j < 12; j++) {
      const q = Math.abs(f.th[j + 1] - f.th[j]) * deg;
      peaks[j] = Math.max(peaks[j], q);
      total += q;
      if (j < 6) fore += q;
      if (j >= 10) rear += q;
    }
    forePeak = Math.max(forePeak, fore);
    const { peduncle, fin } = tailAngles(f);
    frames.push({ peduncle: Math.abs(peduncle) * deg, fin: fin * deg, tip: finTip(f, 1),
      centre: [f.px[4], f.py[4]], mid: [f.px[6], f.py[6]] });
  }
  assert.equal(frames.length, (seconds - skip) * fps);
  assert.equal(stops, 0, 'natural swimming must not need joint stops');
  const angles = frames.map(r => r.peduncle);
  return { frames, peaks, forePeak, rootPeak, share: rear / total, catches: world.count - 1,
    average: mean(angles), peak: Math.max(...angles) };
}

function excursion(path) {
  const hi = [], lo = [];
  for (let i = 1; i < path.length - 1; i++) {
    if (path[i] > path[i - 1] && path[i] >= path[i + 1]) hi.push(path[i]);
    if (path[i] < path[i - 1] && path[i] <= path[i + 1]) lo.push(path[i]);
  }
  return mean(hi) - mean(lo);
}

test('straight swimming keeps the midbody quiet while the caudal tips sweep and pitch', t => {
  const { frames, share } = record(30, 0, 10);
  // Project onto the normal of the fitted course. The nose and the tip oscillate.
  const mid = (frames.length - 1) / 2;
  const slope = axis => fps * frames.reduce((s, r, i) => s + (i - mid) * r.centre[axis], 0)
    / frames.reduce((s, _, i) => s + (i - mid) ** 2, 0);
  const u = slope(0), v = slope(1), speed = Math.hypot(u, v);
  const lateral = ([x, y]) => (y * u - x * v) / speed;
  const sweep = key => excursion(frames.map(r => lateral(r[key])));
  const forkLength = 1.854; // m, snout to fork on the resting v3 mesh
  const tip = sweep('tip'), ratio = sweep('mid') / tip;
  const angle = frames.filter((_, i) => (i + 1) % 4 === 0).map(r => r.fin); // 15 fps
  const lo = Math.min(...angle), hi = Math.max(...angle);
  t.diagnostic(`${speed.toFixed(2)} m/s, tip ${(100 * tip / forkLength).toFixed(2)}% FL, mid/tip ${ratio.toFixed(3)}, fin ${lo.toFixed(1)} to ${hi.toFixed(1)} deg, rear ${(100 * share).toFixed(1)}%`);
  assert.ok(speed > 2);
  assert.ok(tip / forkLength >= 0.17 && tip / forkLength <= 0.20);
  assert.ok(ratio < 0.17 && share > 0.55);
  assert.ok(lo < -27 && lo > -40 && hi > 27 && hi < 40);
});

test('measure the external peduncle angle across moderate and alternating maximum turns', t => {
  const left = record(6, 0.5), right = record(6, -0.5);
  const hard = record(30, time => Math.floor(time / 3) % 2 ? -1 : 1);
  t.diagnostic(`half-turn means ${left.average.toFixed(1)} / ${right.average.toFixed(1)} deg, alternating peak ${hard.peak.toFixed(1)} deg`);
  for (const r of [left, right]) assert.ok(r.average >= 18 && r.average <= 24);
  assert.ok(Math.abs(left.average - right.average) < 2);
  assert.ok(hard.peak > 50 && hard.peak <= 62);
});

test('pursuit concentrates bending at the two peduncle joints and preserves capture performance', t => {
  const r = record(60, 'hunt');
  t.diagnostic('axial joint peaks (deg) ' + r.peaks.map(q => q.toFixed(1)).join(' '));
  t.diagnostic(`${r.catches} catches, peduncle mean ${r.average.toFixed(1)} / peak ${r.peak.toFixed(1)} deg, front six peak ${r.forePeak.toFixed(1)} deg, rear ${(100 * r.share).toFixed(1)}%, ray root peak ${r.rootPeak.toFixed(1)} deg`);
  assert.ok(r.catches >= 22);
  assert.ok(r.peak > 50 && r.peak <= 62 && r.average < 29);
  assert.ok(r.forePeak < 12 && r.share > 0.55);
  assert.ok(r.peaks.slice(0, 6).every(q => q > 0 && q < 4));
  assert.ok(r.peaks.slice(6, 10).every(q => q > 2 && q < 10));
  assert.ok(r.peaks[10] > 12 && r.peaks[11] > r.peaks[10]);
  assert.ok(r.rootPeak < 26);
});

test('tip projections agree with both v3 lobe bones through turns and passive motion', requiresModel, () => {
  const root = loadRig(), apply = bindBones(root), f = createSwimmer();
  // Distal v3 vertices, each fully weighted to its lobe. Use actual rest transforms.
  const tips = [1, -1].map(side => {
    const bone = root.getObjectByName(side > 0 ? 'cauU' : 'cauD');
    const rest = new Vector3(-0.999583, side > 0 ? 0.387016 : -0.378682, 0);
    return { side, bone, point: bone.worldToLocal(rest) };
  });
  for (let i = 0; i < 8 / STEP; i++) {
    if (i === 4 / STEP) f.setFinControl(false);
    f.step(STEP, 1, Math.floor(i * STEP / 2) % 2 ? -1 : 1);
    if (i % 10) continue;
    apply(f);
    root.updateMatrixWorld(true);
    for (const { side, bone, point } of tips) {
      const p = bone.localToWorld(point.clone()), [x, y] = finTip(f, side);
      assert.ok(Math.hypot(p.x - x, p.z + y) < 0.001, 'projected tip off by more than 1 mm');
    }
  }
});
