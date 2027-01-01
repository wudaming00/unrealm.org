// Same bones, muscles, water and nerve signals in MuJoCo and in creature.js: do they agree?
import loadMujoco from '@mujoco/mujoco';
import assert from 'node:assert/strict';
import { waterForce, MuscleFish, BODY, NB, NJ, NM } from '../creature.js';
import { FinControl } from '../fins.js';
import { resistance } from '../joints.js';

const mj = await loadMujoco();
const f = new MuscleFish();
const body = (k) => {
  const L = f.len[k], c = f.com[k], x = k === 0 ? 0 : k === 1 ? 0 : -f.len[k - 1];
  let s = '';
  if (k === 0) s += `<body name="b0"><joint type="slide" axis="1 0 0"/><joint type="slide" axis="0 1 0"/><joint type="hinge" axis="0 0 1"/>`;
  else s += `<body name="b${k}" pos="${x} 0 0"><joint type="hinge" axis="0 0 1" stiffness="${f.k[k - 1]}" damping="${f.p.zeta * f.k[k - 1]}"/>`;
  s += `<inertial pos="${-c} 0 0" mass="${f.mass[k]}" diaginertia="${f.inertia[k]} ${f.inertia[k]} ${f.inertia[k]}"/>`;
  if (k < NM) { const m = f.muscle[k]; s += `<site name="pL${k}" pos="${(k === 0 ? 1 : -1) * 0 + (k === 0 ? m.a : -(L - m.a))} ${m.wa} 0"/><site name="pR${k}" pos="${k === 0 ? m.a : -(L - m.a)} ${-m.wa} 0"/>`; }
  if (k >= 1 && k <= NM) { const m = f.muscle[k - 1]; s += `<site name="cL${k}" pos="${-m.b} ${m.wb} 0"/><site name="cR${k}" pos="${-m.b} ${-m.wb} 0"/>`; }
  return s;
};
let xml = '<mujoco><compiler angle="radian" inertiafromgeom="false" balanceinertia="false"/><option timestep="0.0005" gravity="0 0 0" integrator="implicitfast"/><worldbody>';
for (let k = 0; k < NB; k++) xml += body(k);
xml += '</body>'.repeat(NB) + '</worldbody><tendon>';
for (let j = 0; j < NM; j++) for (const s of 'LR') xml += `<spatial name="t${s}${j}"><site site="p${s}${j}"/><site site="c${s}${j + 1}"/></spatial>`;
xml += '</tendon><actuator>';
for (let j = 0; j < NM; j++) for (const s of 'LR') { const m = f.muscle[j]; xml += `<muscle tendon="t${s}${j}" force="${m.f0}" lengthrange="${0.7 * m.rest} ${1.3 * m.rest}" range="0.7 1.3" lmin="0.5" lmax="1.6" vmax="1.5" fpmax="1.3" fvmax="1.2" timeconst="0.02 0.05" ctrllimited="false"/>`; }
xml += '</actuator></mujoco>';
const model = mj.MjModel.from_xml_string(xml), data = new mj.MjData(model);
mj.mj_forward(model, data);

// MuJoCo handles the linear spring. Apply the extra soft-tissue load at its own state.
// This protocol stays within the stops. Large impulses are tested in joints.test.mjs.
const dt = 0.0005;
const fish = new MuscleFish({ finControl: !process.argv.includes('--passive') });
// Use MuJoCo's own actuators, joint angles and velocity for the second fin controller.
const mjFins = fish.fins ? new FinControl() : null;
let worst = 0;
function mjWater() {
  const xp = data.xpos, xm = data.xmat, xi = data.xipos, cv = data.cvel, sc = data.subtree_com, out = data.xfrc_applied;
  for (let k = 0; k < NB; k++) {
    const b = k + 1, tx = xm[9 * b], ty = xm[9 * b + 3], nx = -ty, ny = tx, s = fish.press[k];
    const px = xp[3 * b] - s * tx, py = xp[3 * b + 1] - s * ty, w = cv[6 * b + 2];
    const vx = cv[6 * b + 3] - w * (py - sc[4]), vy = cv[6 * b + 4] + w * (px - sc[3]);
    const vt = vx * tx + vy * ty, vn = vx * nx + vy * ny;
    mjFins?.senseFlow(k, vt, vn, dt);
    const [fn, , ft, yaw] = waterForce(fish.p, k, fish.h[k], fish.w[k], fish.len[k], vt, vn, mjFins, w);
    const fx = ft * tx + fn * nx, fy = ft * ty + fn * ny;
    out[6 * b] = fx; out[6 * b + 1] = fy; out[6 * b + 5] = (px - xi[3 * b]) * fy - (py - xi[3 * b + 1]) * fx + yaw;
  }
}
const T = 6;
for (let i = 0; i < T / dt; i++) {
  const t = i * dt, drive = 1, turn = t > 3 ? 0.6 : 0;
  fish.step(dt, drive, turn);
  if (mjFins) {
    const v = data.qvel;
    mjFins.step(dt, Math.hypot(v[0], v[1]), drive, turn, data.act, data.qpos[3 + NJ - 1], data.qpos[3 + NJ - 2]);
  }
  for (let j = 0; j < NJ; j++) {
    const q = data.qpos[3 + j], rate = data.qvel[3 + j];
    const soft = resistance(fish.joints[j], q, rate, fish.k[j], fish.p.limit);
    assert.ok(Math.abs(q) < fish.joints[j].max && fish.impulses[j] === 0);
    data.qfrc_applied[3 + j] = soft.torque + (mjFins?.torque(j) ?? 0);
  }
  const c = data.ctrl; for (let q = 0; q < 2 * NM; q++) c[q] = fish.nerve[q];
  mjWater(); mj.mj_step(model, data);
  if ((i + 1) % (1 / dt) === 0) {
    const q = data.qpos, e = Math.hypot(q[0] - fish.x, q[1] - fish.y);
    worst = Math.max(worst, e);
    let dj = 0; for (let j = 0; j < NJ; j++) dj = Math.max(dj, Math.abs(q[3 + j] - (fish.th[j + 1] - fish.th[j])));
    assert.ok(dj < Math.PI / 180, 'joint divergence over one degree');
    console.log(`t=${(t + dt).toFixed(0)}s  MuJoCo (${q[0].toFixed(3)}, ${q[1].toFixed(3)}, ${(q[2] * 57.3).toFixed(1)}deg)  creature.js (${fish.x.toFixed(3)}, ${fish.y.toFixed(3)}, ${(fish.th[0] * 57.3).toFixed(1)}deg)  gap ${(e * 1000).toFixed(1)} mm  worst joint gap ${(dj * 57.3).toFixed(2)} deg`);
  }
}
assert.ok(worst < 0.02, 'position divergence over 20 mm at a one-second sample');
