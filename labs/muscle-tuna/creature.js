// 一条靠肌肉游动的金枪鱼：骨骼 → 肌肉 → 脊髓 → 大脑，再加上水。这里没有任何存好的动作。
// 俯视平面内的物理：x 向前，y 向左，角度逆时针为正。单位：米、千克、秒、牛。
import { FinControl } from './fins.js';
import { JOINTS, resistance } from './joints.js';

// 每一节的关节位置、长度、半高、半宽，量自 Unrealm 的 bluefin-tuna-v3-lod2.glb（体长 2 米）。
export const BODY = [
  // 名字     关节 x   长度    半高   半宽
  ['head',   0.471, 0.529,  0.155, 0.145], // 头从第一个关节向前长
  ['V01',    0.471, 0.0946, 0.249, 0.194],
  ['V02',    0.376, 0.0946, 0.259, 0.194],
  ['V03',    0.282, 0.0946, 0.261, 0.193],
  ['V04',    0.187, 0.0946, 0.256, 0.186],
  ['V05',    0.093, 0.0946, 0.244, 0.176],
  ['V06',   -0.002, 0.0946, 0.224, 0.163],
  ['V07',   -0.097, 0.0946, 0.196, 0.146],
  ['V08',   -0.191, 0.0946, 0.163, 0.123],
  ['V09',   -0.286, 0.0946, 0.128, 0.099],
  ['V10',   -0.380, 0.0946, 0.093, 0.075],
  ['hyp',   -0.475, 0.2280, 0.045, 0.050],
  ['tail1', -0.703, 0.1430, 0.060, 0.015],
  ['cauM',  -0.846, 0.1540, 0.343, 0.004],
];
export const NB = BODY.length;      // 14 节身体
export const NJ = NB - 1;           // 13 个关节
export const NM = 11;               // 11 对等效躯干肌，末两关节另受尾腱力矩

// 按直游的尾鳍角、尾尖摆幅和转弯时的尾柄角联合调校。参数是模型估计值，
// 没有把外部观测角当作单节椎骨的活动上限。取点和复测方法见 README。
export const TUNED = {
  finControl: true, // 关闭可复现只有躯干肌、尾部被动随动的对照组
  kBody: 52000, kPow: 2.1, kMin: 900, // 前躯抗弯，向后随体高递减，N·m/rad
  kHyp: 180, kTail: 26, kFin: 12, limit: 0.45, zeta: 0.01, // 尾柄前、尾柄后、鳍条的刚度及非线性尺度和阻尼
  sigma: 3.5e5, gain0: 0.22, gainPow: 1.4, amp: 1, ampLow: 0.3, // 肌肉应力（Pa）和激活分布
  fMin: 0.8, fMax: 1.85, wave: 1.9, turnGain: 0.64, turnFlat: 0, // 频率（Hz）、激活波长（体长）和转向偏置
  cSide: 1, cLift: 1.35, cFin: 3.8, cSkin: 0.005, cYaw: 1.3,
};

const RHO = 1000, N = NB + 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// 用本步已分解的有效质量矩阵求解。关节到限时可复用同一次 Cholesky 分解。
function solve(A, v) {
  for (let i = 0; i < N; i++) {
    let x = v[i];
    for (let k = 0; k < i; k++) x -= A[i * N + k] * v[k];
    v[i] = x / A[i * N + i];
  }
  for (let i = N - 1; i >= 0; i--) {
    let x = v[i];
    for (let k = i + 1; k < N; k++) x -= A[k * N + i] * v[k];
    v[i] = x / A[i * N + i];
  }
}

// 肌肉的力：长度曲线、速度曲线、被动拉力（Hill 型，和 MuJoCo 的公式一致）
const LMIN = 0.5, LMAX = 1.6, VMAX = 1.5, FPMAX = 1.3, FVMAX = 1.2;
function lengthGain(L) {
  if (L < LMIN || L > LMAX) return 0;
  const a = (LMIN + 1) / 2, b = (1 + LMAX) / 2;
  if (L <= a) return 0.5 * ((L - LMIN) / (a - LMIN)) ** 2;
  if (L <= 1) return 1 - 0.5 * ((1 - L) / (1 - a)) ** 2;
  if (L <= b) return 1 - 0.5 * ((L - 1) / (b - 1)) ** 2;
  return 0.5 * ((LMAX - L) / (LMAX - b)) ** 2;
}
function speedGain(V) {
  const y = FVMAX - 1;
  if (V <= -1) return [0, 0];
  if (V <= 0) return [(V + 1) ** 2, 2 * (V + 1)];
  if (V <= y) return [FVMAX - (y - V) ** 2 / y, 2 * (y - V) / y];
  return [FVMAX, 0];
}
function passive(L) {
  const b = (1 + LMAX) / 2;
  if (L <= 1) return 0;
  const x = (L - 1) / (b - 1);
  return L <= b ? FPMAX * 0.5 * x * x : FPMAX * (0.5 + (L - b) / (b - 1));
}

// 水对一节身体的力（法向 fn、阻尼 dn、切向 ft、偏航力矩）。vt 是纵向速度，vn 是横向速度。
export function waterForce(p, k, h, w, len, vt, vn, fins = null, omega = 0) {
  const q = 0.5 * RHO;
  if (k >= 12) { // 尾柄末端和尾鳍：像机翼一样，斜着切水就有升力，推力从这里来
    const spread = fins ? 0.94 + 0.12 * fins.fan : 1;
    const area = k === 13 ? 0.058 * spread : 0.016, c = q * p.cFin * area * Math.hypot(vt, vn);
    return [-c * vn, c, -q * 0.016 * area * Math.abs(vt) * vt, 0];
  }
  const side = 2 * h * len + (fins?.sideArea(k) ?? 0);
  const c = q * p.cSide * side * Math.abs(vn), l = q * p.cLift * side * Math.abs(vt);
  const pressure = q * Math.abs(vt) * vt;
  let drag = pressure * p.cSkin * Math.PI * (h + w) * len, yaw = 0;
  if (fins && k === 1) {
    const scale = pressure * 0.0012; // 单侧胸鳍全展的等效阻力面积（m²）
    drag += scale * (fins.left + fins.right);
    yaw = 0.25 * scale * (fins.left - fins.right);
  }
  // 躯干升力向纵向投影，大侧滑时衰减。返还的功率至多为 l * vn²。
  const lift = q * p.cLift * side * vn * vn * vt / Math.max(0.01, Math.hypot(vt, vn));
  // 随躯干转动的横向水动量近似。纵向力与偏航力矩成对，净功率为零。
  // 大侧滑时削弱这个小角度近似。横速为纵速 40% 时减半，低速时避免除零。
  const slip = 2.5 * vn / Math.max(0.01, Math.abs(vt));
  const incidence = 1 / (1 + slip * slip * slip * slip);
  const lateral = k < 11 ? incidence * p.cYaw * RHO * Math.PI * h * h * len * vn : 0;
  return [-(c + l) * vn, 2 * c + l, lift - drag + lateral * omega, yaw - lateral * vt];
}

export class MuscleFish {
  constructor(params = {}) {
    const p = this.p = { ...TUNED, ...params };
    const len = this.len = BODY.map(b => b[2]), h = BODY.map(b => b[3]), w = BODY.map(b => b[4]);
    this.h = h; this.w = w;
    this.mass = BODY.map((b, i) => i === 0 ? RHO * Math.PI * h[0] * w[0] * len[0] * 0.8 : i === 13 ? 0.5 : RHO * Math.PI * h[i] * w[i] * len[i]);
    this.inertia = this.mass.map((m, i) => m * (len[i] ** 2 / 12 + w[i] ** 2 / 4));
    this.com = len.map((l, i) => i === 0 ? -0.42 * l : l / 2);    // 关节到重心的距离，向后为正
    this.press = len.map((l, i) => i === 0 ? -0.45 * l : l / 2);  // 关节到受水压中心的距离

    // 质量矩阵里不随姿势变化的部分
    const beta = (k, j) => k === 0 ? (j === 0 ? this.com[0] : 0) : j === 0 || j > k ? 0 : j < k ? len[j] : this.com[k];
    this.S = new Float64Array(NB * NB); this.T = new Float64Array(NB); this.mTot = 0;
    for (let k = 0; k < NB; k++) {
      this.mTot += this.mass[k];
      for (let i = 0; i < NB; i++) {
        this.T[i] += this.mass[k] * beta(k, i);
        for (let j = 0; j < NB; j++) this.S[i * NB + j] += this.mass[k] * beta(k, i) * beta(k, j);
      }
    }

    // 关节弹性（脊柱、皮和腱）
    this.joints = JOINTS;
    this.impulses = new Float64Array(NJ);
    this.response = Array.from({ length: NJ }, () => new Float64Array(N));
    this.k = new Float64Array(NJ);
    for (let j = 0; j < 10; j++) this.k[j] = p.kMin + p.kBody * (h[j + 1] / 0.261) ** (2 * p.kPow);
    this.k[10] = p.kHyp; this.k[11] = p.kTail; this.k[12] = p.kFin;

    // 肌肉：从前一节的中段拉到后一节的中段，离中线 0.6 倍半宽
    this.muscle = [];
    for (let j = 0; j < NM; j++) {
      const a = j === 0 ? 0.05 : len[j] / 2, b = len[j + 1] / 2;
      const wa = 0.6 * (j === 0 ? w[1] : w[j]), wb = 0.6 * w[j + 1];
      const area = 0.45 * Math.PI * (j === 0 ? h[1] * w[1] : (h[j] * w[j] + h[j + 1] * w[j + 1]) / 2);
      this.muscle.push({ a, b, wa, wb, rest: Math.hypot(a + b, wa - wb), f0: p.sigma * area });
    }
    this.gain = Float64Array.from({ length: NM }, (_, j) => p.gain0 + (1 - p.gain0) * (j / (NM - 1)) ** p.gainPow);
    // 转向偏侧募集也沿躯干向后增强。turnFlat = 1 可对照原有的均匀偏置。
    this.bend = this.gain.map(g => p.turnGain * (p.turnFlat + (1 - p.turnFlat) * g));
    this.lag = Float64Array.from({ length: NM }, (_, j) => j === 0 ? 0 : 2 * Math.PI * (BODY[j][1] - BODY[j + 1][1]) / (p.wave * 2));

    this.A = new Float64Array(N * N); this.rhs = new Float64Array(N); this.g = new Float64Array(N);
    this.cos = new Float64Array(NB); this.sin = new Float64Array(NB);
    this.px = new Float64Array(NB); this.py = new Float64Array(NB);
    this.reset();
  }

  reset(x = 0, y = 0, heading = 0, speed = 0) {
    this.fins = this.p.finControl ? new FinControl() : null;
    this.x = x; this.y = y; this.vx = speed * Math.cos(heading); this.vy = speed * Math.sin(heading);
    this.th = new Float64Array(NB).fill(heading); this.om = new Float64Array(NB);
    this.act = new Float64Array(2 * NM); this.nerve = new Float64Array(2 * NM);
    this.phase = new Float64Array(NM); for (let j = 1; j < NM; j++) this.phase[j] = this.phase[j - 1] - this.lag[j];
    this.impulses.fill(0);
    this.makeRoomFor = null;
    this.pushes = []; this.time = 0; this.pose();
  }

  // 保留游速、姿态和肌节相位，方便在同一段游动中比较主动鳍与随动鳍。
  setFinControl(enabled) {
    this.p.finControl = !!enabled;
    if (this.p.finControl !== !!this.fins) this.fins = enabled ? new FinControl() : null;
  }

  pose() {
    const { th, cos, sin, px, py, len } = this;
    for (let k = 0; k < NB; k++) { cos[k] = Math.cos(th[k]); sin[k] = Math.sin(th[k]); }
    px[0] = px[1] = this.x; py[0] = py[1] = this.y;
    for (let k = 2; k < NB; k++) { px[k] = px[k - 1] - len[k - 1] * cos[k - 1]; py[k] = py[k - 1] - len[k - 1] * sin[k - 1]; }
  }

  // 脊髓：一串互相牵着的节拍器，左右轮流。大脑只告诉它快慢（drive）和转向（turn，左为正）。
  spine(dt, drive, turn) {
    const { p, phase, lag, gain, bend, nerve } = this;
    const f = drive > 0.02 ? p.fMin + (p.fMax - p.fMin) * drive : 0, amp = drive > 0.02 ? p.amp * (p.ampLow + (1 - p.ampLow) * drive) : 0;
    let prev = phase[0];
    phase[0] += dt * 2 * Math.PI * f;
    for (let j = 1; j < NM; j++) {
      const old = phase[j];
      phase[j] += dt * (2 * Math.PI * f + 8 * Math.sin(prev - old - lag[j]));
      prev = old;
    }
    for (let j = 0; j < NM; j++) {
      const s = Math.sin(phase[j]);
      nerve[2 * j] = clamp(gain[j] * amp * Math.max(s, 0) + bend[j] * Math.max(turn, 0), 0, 1);      // 左
      nerve[2 * j + 1] = clamp(gain[j] * amp * Math.max(-s, 0) + bend[j] * Math.max(-turn, 0), 0, 1); // 右
    }
  }

  // 在第 seg 节上推一把：力的方向是世界坐标，持续 seconds 秒
  push(seg, fx, fy, seconds) { this.pushes.push({ seg, fx, fy, left: seconds }); }
  // 横着戳一下。side = 1 往左推，-1 往右推。越靠尾巴越轻，力也小一些
  poke(seg, side) {
    const f = side * 5000 * (seg < 6 ? 1 : seg < 9 ? 0.5 : 0.2);
    this.push(seg, -this.sin[seg] * f, this.cos[seg] * f, 0.18);
  }

  // 某一节上一点的力，换算到所有关节
  addForce(k, s, fx, fy) {
    const { rhs, sin, cos, len } = this;
    rhs[0] += fx; rhs[1] += fy;
    for (let j = 1; j < k; j++) rhs[2 + j] -= len[j] * (-sin[j] * fx + cos[j] * fy);
    rhs[2 + k] -= s * (-sin[k] * fx + cos[k] * fy);
  }

  // 极端外推可能在一步内越过软组织的缓冲区。对相邻两节施加一对等反角冲量，
  // 用有效质量分配速度变化，连带更新整条鱼。多处同时到限时迭代至相容。
  constrain(dt) {
    const { joints, th, om, impulses, response, A } = this;
    impulses.fill(0);
    for (let pass = 0; pass < 128; pass++) {
      let changed = false;
      for (let j = 0; j < NJ; j++) {
        const max = joints[j].max, a = j + 2, b = a + 1;
        const next = th[j + 1] - th[j] + dt * (om[j + 1] - om[j]);
        if (!impulses[j] && Math.abs(next) <= max) continue;
        const v = response[j];
        if (!impulses[j]) {
          v.fill(0); v[a] = -1; v[b] = 1;
          solve(A, v);
        }
        const mobility = v[b] - v[a], free = next - dt * mobility * impulses[j];
        const required = (clamp(free, -max, max) - free) / (dt * mobility);
        const delta = required - impulses[j];
        if (Math.abs(dt * mobility * delta) < 1e-10) continue;
        impulses[j] = required;
        this.vx += delta * v[0]; this.vy += delta * v[1];
        for (let k = 0; k < NB; k++) om[k] += delta * v[2 + k];
        changed = true;
      }
      if (!changed) break;
    }
  }

  step(dt, drive, turn, wet = true) {
    const { p, A, rhs, g, th, om, cos, sin, S, T, len, act, nerve } = this;
    this.spine(dt, drive, turn);
    this.fins?.step(dt, Math.hypot(this.vx, this.vy), drive, turn, act, th[13] - th[12], th[12] - th[11]);
    A.fill(0); rhs.fill(0);

    // 骨骼的惯性
    A[0] = A[N + 1] = this.mTot;
    for (let i = 0; i < NB; i++) {
      const r = (2 + i) * N;
      A[r] = T[i] * sin[i]; A[r + 1] = -T[i] * cos[i];
      rhs[0] -= T[i] * om[i] * om[i] * cos[i]; rhs[1] -= T[i] * om[i] * om[i] * sin[i];
      for (let j = 0; j <= i; j++) {
        const c = cos[i] * cos[j] + sin[i] * sin[j], s = S[i * NB + j];
        A[r + 2 + j] = s * c;
        if (i !== j) { // sin(θj − θi)
          const d = sin[j] * cos[i] - cos[j] * sin[i];
          rhs[2 + i] += s * om[j] * om[j] * d; rhs[2 + j] -= s * om[i] * om[i] * d;
        }
      }
      A[r + 2 + i] += this.inertia[i];
    }

    // 关节：弹性 + 左右两条肌肉
    for (let j = 0; j < NJ; j++) {
      const q = th[j + 1] - th[j], qd = om[j + 1] - om[j];
      const soft = resistance(this.joints[j], q, qd, this.k[j], p.limit);
      let tq = -this.k[j] * (q + p.zeta * qd) + soft.torque;
      let damp = p.zeta * this.k[j] + soft.damping;
      if (j >= NM && this.fins) tq += this.fins.torque(j);
      if (j < NM) {
        const m = this.muscle[j], cq = Math.cos(q), sq = Math.sin(q);
        for (let side = 0; side < 2; side++) {
          const e = side ? -1 : 1, i = 2 * j + side;
          const u = nerve[i], tau = u > act[i] ? 0.02 * (0.5 + 1.5 * act[i]) : 0.05 / (0.5 + 1.5 * act[i]);
          act[i] = clamp(act[i] + dt * (u - act[i]) / Math.max(tau, dt), 0, 1);
          // 前端 (a, e·wa)，后端 R(q)·(−b, e·wb)
          const dx = m.a + m.b * cq + e * m.wb * sq, dy = e * m.wa + m.b * sq - e * m.wb * cq, l = Math.hypot(dx, dy);
          const arm = (dx * (-m.b * sq + e * m.wb * cq) + dy * (m.b * cq + e * m.wb * sq)) / l;
          const L = l / m.rest, [fv, dfv] = speedGain(arm * qd / (m.rest * VMAX)), fl = lengthGain(L);
          tq -= m.f0 * (act[i] * fl * fv + passive(L)) * arm;
          damp += m.f0 * act[i] * fl * dfv * arm * arm / (m.rest * VMAX);
        }
      }
      rhs[2 + j + 1] += tq; rhs[2 + j] -= tq;
      const imp = dt * damp + dt * dt * (this.k[j] + soft.tangent), a = 2 + j, b = 3 + j;
      A[a * N + a] += imp; A[b * N + b] += imp; A[b * N + a] -= imp;
    }

    // 水：每一节被水推；尾鳍像机翼一样产生推力
    if (wet) for (let k = 0; k < NB; k++) {
      const s = this.press[k];
      let vx = this.vx, vy = this.vy;
      for (let j = 1; j < k; j++) { vx += len[j] * om[j] * sin[j]; vy -= len[j] * om[j] * cos[j]; }
      vx += s * om[k] * sin[k]; vy -= s * om[k] * cos[k];
      const vt = vx * cos[k] + vy * sin[k], vn = -vx * sin[k] + vy * cos[k];
      this.fins?.senseFlow(k, vt, vn, dt);
      const [fn, dn, ft, yaw] = waterForce(p, k, this.h[k], this.w[k], len[k], vt, vn, this.fins, om[k]);
      this.addForce(k, s, ft * cos[k] - fn * sin[k], ft * sin[k] + fn * cos[k]);
      rhs[2 + k] += yaw;
      g.fill(0); g[0] = -sin[k]; g[1] = cos[k];
      for (let j = 1; j < k; j++) g[2 + j] = -len[j] * (sin[j] * sin[k] + cos[j] * cos[k]);
      g[2 + k] -= s;
      for (let i = 0; i <= 2 + k; i++) if (g[i]) for (let j = 0; j <= i; j++) A[i * N + j] += dt * dn * g[i] * g[j];
    }

    for (const q of this.pushes) { this.addForce(q.seg, this.press[q.seg], q.fx, q.fy); q.left -= dt; }
    if (this.pushes.length) this.pushes = this.pushes.filter(q => q.left > 0);

    // 解出加速度，往前走一步
    for (let i = 0; i < N; i++) {
      for (let j = 0; j <= i; j++) {
        let v = A[i * N + j];
        for (let k = 0; k < j; k++) v -= A[i * N + k] * A[j * N + k];
        A[i * N + j] = i === j ? Math.sqrt(Math.max(v, 1e-12)) : v / A[j * N + j];
      }
    }
    solve(A, rhs);
    this.vx += dt * rhs[0]; this.vy += dt * rhs[1];
    for (let k = 0; k < NB; k++) om[k] += dt * rhs[2 + k];
    this.constrain(dt);
    this.x += dt * this.vx; this.y += dt * this.vy;
    for (let k = 0; k < NB; k++) th[k] += dt * om[k];
    this.time += dt; this.pose();
  }

  // 头尖的位置；身体朝向取前半身的连线，免得被摆头骗到
  nose() { return [this.x + this.len[0] * this.cos[0], this.y + this.len[0] * this.sin[0]]; }
  course() { return Math.atan2(this.py[0] - this.py[7], this.px[0] - this.px[7]); }
}

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// 大脑：只看得见猎物在哪，只输出两个数。它不知道自己有几条肌肉，只知道自己最小能转多大的圈。
export const TURN_RADIUS = 2.0;
export function brain(fish, prey) {
  const [nx, ny] = fish.nose(), dx = prey.x - nx, dy = prey.y - ny, dist = Math.hypot(dx, dy);
  const bearing = wrap(Math.atan2(dy, dx) - fish.course());
  // 猎物落在转弯圈里面，怎么拐都够不着：先往前游开，再掉头
  const inside = dist < 2 * TURN_RADIUS * Math.abs(Math.sin(bearing)) - 0.4 || (Math.abs(bearing) > 1.6 && dist < 2.2);
  // 被推到转弯圈内侧后，等拉开足够的距离再转。否则临界位置会每 50 ms
  // 在直游和满舵之间切换，绕着猎物打转。更换目标立刻解除旧目标的判断。
  const clearing = fish.makeRoomFor === prey && dist < 2 * TURN_RADIUS + 0.9 && Math.abs(bearing) > 0.5;
  fish.makeRoomFor = clearing || (inside && Math.abs(bearing) > 0.85) ? prey : null;
  return { drive: inside ? 1 : clamp(0.45 + dist * 0.25, 0.6, 1), turn: inside || fish.makeRoomFor ? 0 : clamp(2 * bearing, -1, 1), dist, bearing };
}
