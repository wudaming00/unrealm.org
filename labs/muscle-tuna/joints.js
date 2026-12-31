// 水平面内的等效关节。V1 随颅骨，其后 38 节椎骨归入 12 段，最后另接尾鳍。
// 每行是区域、后方第一节椎骨、端面有效半宽和静止间隙（mm）。
// 这些是适配 v3 骨架的几何近似，不是单节椎骨的活体实测活动范围。
const profile = [
  ['颅后',    2, 17.5, 2.8],
  ['前躯',    5, 18.0, 2.8],
  ['前躯',    8, 18.5, 2.9],
  ['前躯',   11, 18.5, 3.05],
  ['中躯',   14, 18.3, 3.25],
  ['中躯',   17, 18.0, 3.35],
  ['中躯',   20, 17.5, 3.5],
  ['后躯',   23, 17.0, 3.65],
  ['后躯',   26, 16.0, 3.8],
  ['后躯',   29, 15.0, 4.1],
  ['尾柄前', 32, 13.0, 5.4], // 带侧隆起的尾柄中段保持刚性，两端可摆动
  ['尾柄后', 37, 10.5, 7.5],
  ['尾鳍根', null, 6.0, 5.2], // 尾下骨板到鳍条的等效铰链
];

export const JOINTS = profile.map(([region, first, radiusMM, gapMM]) => {
  const radius = radiusMM / 1000, gap = gapMM / 1000;
  // 两端面绕间隙中点转动。内侧边缘保留 10% 的投影间隙，避免骨面相穿。
  const max = 2 * Math.atan(0.9 * gap / (2 * radius));
  return { region, first, radius, gap, max, onset: 0.60 * max };
});

// 沿两端面夹角的平分线量两侧的间隙，side = ±1。
export function clearance(joint, q, side) {
  return joint.gap * Math.cos(q / 2) + side * 2 * joint.radius * Math.sin(q / 2);
}

// 椎间组织的渐进抗弯。返回基础线性弹簧以外的力矩、切线刚度和阻尼。
// 弯曲时韧带逐渐绷紧，回正时解除附加阻尼。正负方向对称。
export function resistance(joint, q, rate, stiffness, limit) {
  const span = joint.max - joint.onset;
  const u = Math.max(0, (Math.abs(q) - joint.onset) / span);
  const cubic = (q / limit) ** 2;
  const end = 4 * stiffness * u * u;
  const damping = q * rate > 0 ? 0.006 * end : 0;
  const torque = -stiffness * q * cubic - Math.sign(q) * end * joint.max * u - damping * rate;
  const tangent = 3 * (stiffness * cubic + end * joint.max / span);
  return { torque, tangent, damping };
}
