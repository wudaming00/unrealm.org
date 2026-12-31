// 将示意鳍条、鳍基肌群和尾腱的端点固定在原 GLB 骨头上。
// 坐标来自 v3 的静止姿态，长度单位为米。这里的颜色只显示模型的控制量。
import * as THREE from 'three';
import { FINLETS } from './fins.js';

export function buildFinAnatomy(root) {
  root.updateMatrixWorld(true);
  const pin = (name, xyz) => {
    const bone = root.getObjectByName(name);
    const local = xyz ? bone.worldToLocal(new THREE.Vector3(...xyz)) : new THREE.Vector3();
    return { bone, local };
  };
  const rays = [], muscles = [], tendons = [];
  const ray = (a, b, r = 0.004) => rays.push({ a, b, r });
  const muscle = (a, b, r, amount) => muscles.push({ a, b, r, amount });

  // 第一背鳍各棘的基点与长度沿背部递减。
  const heights = [0.42, 0.411, 0.383, 0.354, 0.334, 0.319, 0.307, 0.298, 0.29, 0.28, 0.27, 0.26, 0.248];
  heights.forEach((height, i) => {
    const name = 'dor' + (i + 1), base = pin(name), p = base.bone.getWorldPosition(new THREE.Vector3());
    const length = height - p.y;
    const anchor = pin(base.bone.parent.name, [p.x + 0.015, p.y * 0.72, 0]);
    const support = pin(base.bone.parent.name, [p.x - 0.062 + 0.003 * i, 0.044 + 0.006 * i, 0]);
    ray(base, support, 0.0046);
    ray(base, pin(name, [p.x - length * (0.62 + 0.1 * i), height, 0]));
    muscle(anchor, pin(name, [p.x - 0.01, p.y, 0]), 0.011, s => s.dorsal);
  });

  for (const [prefix, sign, offset] of [['sd', 1, 0], ['an', -1, -0.097]]) {
    // 两组软鳍的基部随体节走，末端跟随各自的鳍条。
    for (let i = 0; i < 7; i++) {
      const u = i / 6, x = offset - 0.05 - u * 0.095, y = sign * (0.22 - 0.03 * u + offset * 0.2);
      const base = pin(prefix + (i < 3 ? 'j2' : 'j3'), [x, y, 0]);
      const mid = pin(prefix + '2', [offset - 0.127 - 0.02 * u, y + sign * (0.075 - 0.052 * u), 0]);
      const tip = pin(prefix + '3', [offset - 0.228 + 0.071 * u, y + sign * (0.141 - 0.1 * u), 0]);
      const anchor = pin(base.bone.parent.name, [x + 0.014 - u * 0.025, y * 0.4, 0]);
      ray(base, anchor, 0.0046);
      ray(base, mid);
      ray(mid, tip, 0.003);
      muscle(pin(base.bone.parent.name, [x + 0.02, y * 0.68, 0]), base, 0.009, s => s.median);
    }
  }

  FINLETS.forEach(({ name, u }, i) => {
    const base = pin(name), p = base.bone.getWorldPosition(new THREE.Vector3());
    ray(base, pin(name, [p.x - 0.032, p.y + Math.sign(p.y) * 0.006, 0]), 0.0028);
    ray(base, pin(base.bone.parent.name, [p.x + 0.012, p.y * 0.44, 0]), 0.002);
    for (const [side, key] of [[-1, 'left'], [1, 'right']]) {
      const anchor = pin(base.bone.parent.name, [p.x + 0.012, p.y * 0.72, side * (0.019 - 0.01 * u)]);
      muscle(anchor, pin(name, [p.x - 0.007, p.y, side * 0.003]), 0.005, s => s.finlets[i][key]);
    }
  });

  for (const [suffix, z, key] of [['_L', -1, 'left'], ['_R', 1, 'right']]) {
    const pec = 'pec' + suffix, pelvis = 'pelv' + suffix;
    // 胸鳍展开与收拢的拮抗肌，分别连到肩带两侧。
    muscle(pin('head', [0.52, 0.055, z * 0.135]), pin(pec, [0.413, 0, z * 0.222]), 0.029, s => s[key]);
    muscle(pin('V02', [0.33, -0.09, z * 0.136]), pin(pec, [0.425, -0.03, z * 0.212]), 0.025, s => 1 - s[key]);
    for (let i = 0; i < 8; i++) {
      const u = i / 7, row = 'pec' + (i < 3 ? 'A' : i < 6 ? 'B' : 'C');
      const base = pin(pec, [0.446 - u * 0.034, 0.01 - u * 0.046, z * 0.201]);
      const mid = pin(row + '1' + suffix, [0.30 + u * 0.083, 0.004 - 0.042 * u, z * (0.304 - 0.086 * u)]);
      const tip = pin(row + '2' + suffix, [0.16 + u * 0.16, -0.026 - u * 0.016, z * (0.35 - 0.09 * u)]);
      ray(base, mid);
      ray(mid, tip, 0.003);
    }
    ray(pin('head', [0.46, -0.01, z * 0.17]), pin(pec), 0.009);
    ray(pin('head', [0.47, -0.176, z * 0.08]), pin(pelvis), 0.005);
    muscle(pin('V01', [0.42, -0.16, z * 0.055]), pin(pelvis), 0.017, s => s.pelvic);
    for (let i = 0; i < 5; i++) {
      const u = i / 4;
      ray(pin(pelvis), pin('pelvT' + suffix, [0.27 + u * 0.04, -0.374 + 0.05 * u, z * (0.08 - 0.035 * u)]));
    }
    const path = [pin('V07', [-0.11, 0, z * 0.088]), pin('V09', [-0.31, 0, z * 0.065]),
      pin('hyp', [-0.486, 0, z * 0.04]), pin('tail1', [-0.706, 0, z * 0.019]),
      pin('cauM', [-0.845, 0, z * 0.007])];
    for (let i = 1; i < path.length; i++) {
      tendons.push({ a: path[i - 1], b: path[i], r: 0.009 - i * 0.0007, amount: s => z < 0 ? s.tendonL : s.tendonR });
    }
  }

  for (const [name, sign] of [['cauU', 1], ['cauD', -1]]) {
    muscle(pin('tail1', [-0.77, 0.004 + sign * 0.012, 0]), pin(name, [-0.865, 0.004 + sign * 0.105, 0]), 0.011, s => s.fan);
    // 叶间的细肌束近似调节鳍条间距，尾下骨腹侧另有通往上叶的斜向肌束。
    if (sign > 0) muscle(pin('tail1', [-0.766, -0.017, 0.005]), pin(name, [-0.829, 0.049, 0.005]), 0.007, s => s.fan);
    for (let i = 0; i <= 10; i++) {
      const u = i / 10, control = u < 0.6 ? name : 'cauM';
      const base = pin('tail1', [-0.802, 0.004 + sign * (0.053 - 0.048 * u), 0]);
      const mid = pin(control, [-0.85 + 0.026 * u ** 0.7, 0.004 + sign * (0.17 - 0.151 * u), 0]);
      const tip = pin(control, [-0.988 + 0.14 * u ** 0.88, 0.004 + sign * (0.372 - 0.34 * u), 0]);
      if (i % 2 === 0) {
        muscle(base, pin(control, [-0.833, 0.004 + sign * (0.097 - 0.074 * u), 0.005]), 0.005, s => 1 - s.fan);
      }
      ray(base, mid, 0.0042);
      ray(mid, tip, 0.003);
    }
  }

  // 三批实例分别画鳍条、鳍基肌群和尾腱。骨骼视图只显示鳍条。
  const group = new THREE.Group(), up = new THREE.Vector3(0, 1, 0);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  const q = new THREE.Quaternion(), matrix = new THREE.Matrix4(), scale = new THREE.Vector3(), color = new THREE.Color();
  function batch(parts, geometry, low, high) {
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ roughness: 0.55 }), parts.length);
    mesh.frustumCulled = false;
    group.add(mesh);
    const rest = new THREE.Color(low), active = new THREE.Color(high ?? low);
    return (fins, visible) => {
      mesh.visible = visible;
      if (!visible) return;
      parts.forEach((part, i) => {
        a.copy(part.a.local).applyMatrix4(part.a.bone.matrixWorld);
        b.copy(part.b.local).applyMatrix4(part.b.bone.matrixWorld);
        const value = part.amount ? part.amount(fins) : 0;
        const r = part.r * (1 + 0.25 * value), length = d.subVectors(b, a).length();
        q.setFromUnitVectors(up, d.divideScalar(length || 1));
        mesh.setMatrixAt(i, matrix.compose(a.lerp(b, 0.5), q, scale.set(r, length, r)));
        mesh.setColorAt(i, color.copy(rest).lerp(active, value));
      });
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    };
  }
  const bone = batch(rays, new THREE.CylinderGeometry(0.29, 1, 1, 7), 0xe3d1ac);
  const tissue = batch(muscles, new THREE.SphereGeometry(1, 12, 8).scale(1, 0.5, 1), 0xe5ae9c, 0xdc1729);
  const tendon = batch(tendons, new THREE.CylinderGeometry(1, 1, 1, 8), 0x51acbd, 0xbffffb);
  return { group, update(fish, showMuscles) {
    root.updateMatrixWorld(true);
    bone(null, true);
    tissue(fish.fins, showMuscles && !!fish.fins);
    tendon(fish.fins, showMuscles && !!fish.fins);
  } };
}
