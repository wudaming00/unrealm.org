import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { BODY, NB, NJ, MuscleFish } from '../creature.js';
import { bindBones } from '../bind.js';
import { JOINTS, clearance } from '../joints.js';
import { Pursuit } from '../pursuit.js';
import { buildSkeleton } from '../skeleton.js';
import { vertebrae } from '../vertebrae.js';
import { loadRig, requiresModel } from './rig.mjs';

test('39 ranked centra fit the 12 axial segments and the skull', () => {
  const list = vertebrae();
  assert.deepEqual(list.map(v => v.rank), Array.from({ length: 39 }, (_, i) => i + 1));
  assert.equal(list[0].k, 0);
  assert.ok(list.every(v => v.front > v.back));
  for (let j = 0; j < NJ - 1; j++) {
    const { first, gap, radius } = JOINTS[j], a = list[first - 2], b = list[first - 1];
    assert.equal(a.k, j);
    assert.equal(b.k, j + 1);
    const pivot = BODY[j][1] - (j ? BODY[j][2] : 0);
    assert.ok(Math.abs(a.back - pivot - gap / 2) < 1e-8);
    assert.ok(Math.abs(b.front - BODY[j + 1][1] + gap / 2) < 1e-8);
    assert.equal(a.r1, radius);
    assert.equal(b.r0, radius);
  }
});

test('rendered seam edges stay on both bone faces and match the physical gap at either stop', requiresModel, () => {
  const model = loadRig(), apply = bindBones(model), s = buildSkeleton(model), f = new MuscleFish();
  const edges = s.connections.geometry.attributes.position, n = edges.count / (2 * NJ);
  const a = new Vector3(), b = new Vector3(), vertex = new Vector3();
  const camera = new PerspectiveCamera(28, 1, 1, 60), w = new Pursuit(f);

  function onFace(pt, segment) {
    const m = s.segments[segment], vertices = m.geometry.attributes.position;
    const local = m.worldToLocal(pt.clone());
    for (let i = 0; i < vertices.count; i++) {
      if (vertex.fromBufferAttribute(vertices, i).distanceTo(local) < 2e-6) return;
    }
    assert.fail('connection off bone face on segment ' + segment);
  }

  f.reset(3, -7, 1.24);
  for (let j = 0; j < NJ; j++) {
    for (const sign of [0, -1, 1]) {
      const q = sign * JOINTS[j].max;
      f.th.fill(1.24);
      f.th.fill(1.24 + q, j + 1);
      f.pose();
      apply(f);
      s.update(f, false, j);
      s.group.updateMatrixWorld(true);
      for (const side of [-1, 1]) {
        const i = 2 * n * j + (side > 0 ? n / 2 : 0);
        a.fromBufferAttribute(edges, i);
        b.fromBufferAttribute(edges, i + n);
        onFace(a, j);
        onFace(b, j + 1);
        assert.ok(Math.abs(a.distanceTo(b) - clearance(JOINTS[j], q, side)) < 1e-6);
      }
      w.inspect(camera, 390, 520, 0.6, j);
      vertex.set(f.px[j+1], 0, -f.py[j+1]).project(camera);
      assert.ok(Math.hypot(vertex.x, vertex.y) < 1e-6 && Math.abs(vertex.z) < 1);
    }
  }

  assert.equal(s.segments.length, NB);
  s.update(f, true);
  s.group.traverse(m => {
    if (!m.isMesh) return;
    for (const attr of Object.values(m.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite));
    assert.ok(m.geometry.index.array.every(i => i < m.geometry.attributes.position.count));
    if (m.isInstancedMesh) assert.ok(m.instanceMatrix.array.every(Number.isFinite));
  });
});
