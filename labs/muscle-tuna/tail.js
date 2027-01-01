// 水平面运动和尾鳍蒙皮共用鳍叶姿态。lobe = 1 上叶，0 中央鳍条，-1 下叶。
export function rayYaw(fish, lobe) {
  const q = fish.th[13] - fish.th[12], s = fish.fins;
  if (!lobe || !s) return q;
  const max = fish.joints[12].max;
  const curl = -1.15 * s.cup + lobe * 0.035 * (s.tendonR - s.tendonL);
  return Math.max(-max, Math.min(max, q + curl));
}

export function raySpread(fish, lobe) {
  return fish.fins ? -lobe * 0.18 * (fish.fins.fan - 0.5) : 0;
}

// v3 两叶的鳍尖在各自转轴后方约 154 mm，离轴高度约 155 mm。
// 先收展再侧摆，取俯视投影。中间的分叉点和尾鳍根都不能代替鳍尖。
export function finTip(fish, lobe) {
  const tilt = raySpread(fish, lobe), yaw = fish.th[12] + rayYaw(fish, lobe);
  const reach = fish.len[13] * Math.cos(tilt) + lobe * 0.155 * Math.sin(tilt);
  return [fish.px[13] - reach * Math.cos(yaw), fish.py[13] - reach * Math.sin(yaw)];
}

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// 参照俯拍研究取外部标志点，返回有符号的弧度。两种角度都跨越多个关节。
export function tailAngles(fish) {
  const { px, py } = fish, [nx, ny] = fish.nose();
  const [ux, uy] = finTip(fish, 1), [dx, dy] = finTip(fish, -1);
  const trunk = Math.atan2(ny - py[6], nx - px[6]);
  const aft = Math.atan2(py[6] - py[12], px[6] - px[12]);
  const toTip = Math.atan2(py[12] - uy, px[12] - ux);
  const toMiddle = Math.atan2(py[12] - (uy + dy) / 2, px[12] - (ux + dx) / 2);
  return {
    peduncle: wrap(toTip - trunk), fin: wrap(toMiddle - aft),
    nose: [nx, ny], mid: [px[6], py[6]], base: [px[12], py[12]],
    upper: [ux, uy], middle: [(ux + dx) / 2, (uy + dy) / 2],
  };
}
