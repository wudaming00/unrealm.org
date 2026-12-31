// 蓝鳍金枪鱼的三维解剖近似。39 节可见椎骨与驱动外皮的分段运动共用关节。
import * as THREE from 'three';
import { BODY, NJ } from './creature.js';
import { BoneGeometry } from './bone-geometry.js';
import { buildVertebra, buildHypurals, vertebrae } from './vertebrae.js';
import { buildSkull } from './skull.js';
import { buildFinAnatomy } from './fin-anatomy.js';

const UP = new THREE.Vector3(0, 1, 0);

// 每个活动间隙的两端分别固定在相邻骨面上。内侧受压、外侧拉长。
// 蓝绿到琥珀色表示接近模型上限，颜色不表示测得的组织应力。
function buildConnections() {
  const n = 16, geometry = new THREE.BufferGeometry(), indices = [];
  const positions = new THREE.BufferAttribute(new Float32Array(2 * n * NJ * 3), 3);
  const colors = new THREE.BufferAttribute(new Float32Array(positions.count * 3), 3);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', colors);
  for (let j = 0; j < NJ; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * 2 * n + i, b = j * 2 * n + (i + 1) % n;
      indices.push(a,b,a+n, b,b+n,a+n);
    }
  }
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const cool = new THREE.Color(0x6cb9be), hot = new THREE.Color(0xff8c30), tint = new THREE.Color();
  mesh.frustumCulled = false;
  return { mesh, update(f, selected) {
    for (let j = 0; j < NJ; j++) {
      const { gap, radius, onset, max } = f.joints[j];
      const q = f.th[j + 1] - f.th[j];
      const u = THREE.MathUtils.clamp((Math.abs(q) - onset) / (max - onset), 0, 1);
      for (let end = 0; end < 2; end++) {
        const k = j + end, dx = (end ? -0.5 : 0.5) * gap;
        for (let i = 0; i < n; i++) {
          const index = (2 * j + end) * n + i, a = i * Math.PI * 2 / n;
          const y = radius * 0.86 * Math.sin(a), z = radius * Math.cos(a);
          positions.setXYZ(index, f.px[j+1] + dx*f.cos[k] + z*f.sin[k], y,
            -f.py[j+1] - dx*f.sin[k] + z*f.cos[k]);
          tint.copy(cool).lerp(hot, u).multiplyScalar((j === selected ? 1.8 : 0.85) + 0.1 * Math.sin(a));
          colors.setXYZ(index, tint.r, tint.g, tint.b);
        }
      }
    }
    positions.needsUpdate = colors.needsUpdate = true;
  } };
}

export function buildSkeleton(root) {
  const parts = Array.from({ length: NJ + 1 }, () => new BoneGeometry()), roof = new BoneGeometry();
  buildSkull(parts[0], roof);
  for (const v of vertebrae()) buildVertebra(parts[v.k], v);
  buildHypurals(parts[12], parts[13]);
  const group = new THREE.Group();
  const bone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.79, side: THREE.DoubleSide });
  const meshes = parts.map((g, k) => {
    const m = new THREE.Mesh(g.finish(BODY[k][1]), bone);
    group.add(m);
    return m;
  });
  const cranium = new THREE.Mesh(roof.finish(BODY[0][1]), bone.clone());
  meshes[0].add(cranium);
  const fins = buildFinAnatomy(root), links = buildConnections();
  group.add(fins.group, links.mesh);
  for (const m of [...meshes, cranium]) m.castShadow = m.receiveShadow = true;
  return { group, cranium, segments: meshes, connections: links.mesh, update(f, showMuscles, selected = null) {
    for (let k = 0; k < meshes.length; k++) {
      meshes[k].position.set(f.px[k], 0, -f.py[k]);
      meshes[k].rotation.y = f.th[k];
    }
    links.update(f, selected);
    fins.update(f, showMuscles);
  } };
}

// 原来那条：把模型里的控制骨画成小圆点和连线
export function buildRig(root) {
  const bones = []; root.traverse(o => { if (o.isBone) bones.push(o); });
  const links = bones.filter(b => b.parent.isBone), group = new THREE.Group();
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(.013, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc23d }), bones.length);
  const lines = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5), new THREE.MeshBasicMaterial({ color: 0xf6e6bd }), links.length);
  dots.frustumCulled = lines.frustumCulled = false; group.add(dots, lines);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), s = new THREE.Vector3();
  return { group, count: bones.length, update() {
    root.updateMatrixWorld(true);
    bones.forEach((o, i) => dots.setMatrixAt(i, m.makeTranslation(a.setFromMatrixPosition(o.matrixWorld))));
    links.forEach((o, i) => { a.setFromMatrixPosition(o.parent.matrixWorld); b.setFromMatrixPosition(o.matrixWorld); d.subVectors(b, a); const l = d.length() || 1e-6; q.setFromUnitVectors(UP, d.divideScalar(l)); lines.setMatrixAt(i, m.compose(a.add(b).multiplyScalar(.5), q, s.set(.0035, l, .0035))); });
    dots.instanceMatrix.needsUpdate = lines.instanceMatrix.needsUpdate = true;
  } };
}
