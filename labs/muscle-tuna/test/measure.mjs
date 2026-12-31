import { MuscleFish, NB, NJ, BODY, TUNED } from '../creature.js';
// Steady straight swimming: speed, how far each part sways, how much each joint swings.
export function measure(params, drive = 1, T = 11, dt = 0.002, from = 6) {
  const f = new MuscleFish(params), n = Math.round(T / dt), n0 = Math.round(from / dt), P = f.p;
  f.reset(0, 0, 0, 1.5);
  const freq = P.fMin + (P.fMax - P.fMin) * drive, cyc = Math.floor((T - from) * freq) / freq, m = Math.round(cyc / dt), n1 = n - m;
  const re = new Float64Array(NJ), im = new Float64Array(NJ), xs = [], ys = Array.from({ length: 4 }, () => []), hd = [];
  let p0;
  for (let i = 0; i < n; i++) {
    f.step(dt, drive, 0);
    if (!Number.isFinite(f.x) || Math.abs(f.vx) > 50) return { bad: true };
    if (i === n1) p0 = [f.x, f.y];
    if (i >= n1) {
      const a = 2 * Math.PI * freq * (i - n1) * dt;
      for (let j = 0; j < NJ; j++) { const q = f.th[j + 1] - f.th[j]; re[j] += q * Math.cos(a) * 2 / m; im[j] += q * Math.sin(a) * 2 / m; }
      xs.push(f.x); [[1, 0], [6, 0], [11, 0], [13, 0]].forEach(([k], c) => ys[c].push([f.px[k], f.py[k]])); hd.push(f.th[0]);
    }
  }
  const dx = f.x - p0[0], dy = f.y - p0[1], dist = Math.hypot(dx, dy), cyc_t = m * dt, ux = dx / dist, uy = dy / dist;
  const sway = ys.map(a => { // Peak-to-peak lateral travel in BL after removing drift.
    const L = a.length, v = a.map(([x, y], i) => -x * uy + y * ux), s0 = (v[L - 1] - v[0]) / (L - 1), w = v.map((q, i) => q - s0 * i);
    const bodyLength = BODY[0][1] + BODY[0][2] - BODY[NB - 1][1] + BODY[NB - 1][2];
    return (Math.max(...w) - Math.min(...w)) / bodyLength;
  });
  const sl = (hd[hd.length - 1] - hd[0]) / (hd.length - 1), h2 = hd.map((q, i) => q - sl * i);
  return { bl: dist / cyc_t / 2, freq, sway, joint: Array.from(re, (r, j) => Math.hypot(r, im[j]) * 57.2958), lagc: Array.from(re, (r, j) => Math.atan2(im[j], r) / 6.28318), head: (Math.max(...h2) - Math.min(...h2)) / 2 * 57.3, drift: Math.abs(sl / dt) * 57.3 };
}
if (process.argv[1].endsWith('measure.mjs')) {
  const fmt = r => r.bad ? 'unstable' : `speed ${r.bl.toFixed(2)} BL/s  beat ${r.freq.toFixed(2)} Hz  peak-to-peak/BL V01 ${r.sway[0].toFixed(3)} V06 ${r.sway[1].toFixed(3)} hyp ${r.sway[2].toFixed(3)} fin ${r.sway[3].toFixed(3)}  head ±${r.head.toFixed(1)}°\n   joints ${r.joint.map(v => v.toFixed(1)).join(' ')}`;
  const t = performance.now(); console.log('drive 1.0', fmt(measure({}, 1))); console.log('ms', (performance.now() - t).toFixed(0)); console.log('drive 0.5', fmt(measure({}, 0.5)));
}
