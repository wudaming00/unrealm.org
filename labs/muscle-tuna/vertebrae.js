import { BODY } from './creature.js';
import { JOINTS } from './joints.js';

// 每个运动段内椎体的相对长度。第一椎与头骨一起运动，最后三节在尾下骨板前缩短。
// 段间端面共用物理计算的半宽和间隙，段内只有固定骨缝。
export function vertebrae() {
  const out = [];
  for (let k = 0; k <= 12; k++) {
    const front = JOINTS[k - 1], back = JOINTS[k];
    const first = front?.first ?? 1;
    const n = (back.first ?? 40) - first;
    const lengths = k === 0 ? [.029] : k === 11 ? [.047, .052, .05, .044, .035]
      : k === 12 ? [.032, .022, .019] : Array(n).fill(BODY[k][2] / n);
    const r0 = front?.radius ?? .018, r1 = k === 12 ? .008 : back.radius;
    const r = i => r0 + (r1 - r0) * i / n;
    let x = k ? BODY[k][1] : BODY[0][1] + lengths[0];
    for (let i = 0; i < n; i++) {
      const a = i === 0 ? (front?.gap ?? 0) / 2 : .0008;
      const b = i === n - 1 ? (k < 12 ? back.gap / 2 : 0) : .0008;
      out.push({ k, rank: first + i, front: x - a, back: x - lengths[i] + b,
        r0: r(i), r1: r(i + 1), seam: i < n - 1 });
      x -= lengths[i];
    }
  }
  return out;
}

// 分区棘突轮廓，列为椎序、神经棘高和后掠、血棘高和后掠（mm，负值朝头部）。
const spines = [
  [1, 34, 14, 0, 0], [3, 56, 41, 0, 0], [7, 92, 61, 0, 0],
  [8, 101, 65, 46, -24], [11, 127, 74, 68, -16], [14, 137, 83, 85, -3],
  [16, 135, 85, 91, 6], [19, 119, 81, 105, 38], [22, 98, 75, 103, 70],
  [25, 82, 72, 84, 82], [28, 61, 67, 62, 79], [31, 37, 53, 36, 53],
  [34, 20, 47, 19, 44], [36, 19, 27, 17, 22], [39, 12, 9, 11, 9],
];
function dimensions(rank) {
  const i = spines.findIndex(row => row[0] >= rank);
  const a = spines[Math.max(0, i - 1)], b = spines[i];
  const u = (rank - a[0]) / (b[0] - a[0] || 1);
  return a.slice(1).map((v, j) => (v + (b[j + 1] - v) * u) / 1000);
}

export function buildVertebra(g, { rank, front, back, r0, r1, seam }) {
  const x = (front + back) / 2, r = (r0 + r1) / 2;
  const [up, sweep, down, rake] = dimensions(rank);
  g.centrum(front, back, r0, r1);
  if (seam) g.sweep([[back,0,0,r1*.87],[back-.0016,0,0,r1*.87]], 1.07, .48, 10);

  for (const sign of [1, -1]) {
    const h = sign > 0 ? up : down, run = sign > 0 ? sweep : rake;
    if (!h) continue;
    // 左右弓脚在脊髓或血管上方合拢。关节突越过椎体边缘，棘端逐渐变薄。
    const arch = Math.min(r * 1.83, h * .67), foot = x + (rank < 23 ? .003 : 0);
    const start = foot - run * .16;
    for (const s of [-1, 1]) {
      g.sweep([[foot,sign*r*.54,s*r*.61,r*.39],
        [foot,sign*arch*.79,s*r*.54,r*.29],[start,sign*arch,0,r*.32]], .78, .91);
      g.sweep([[x,sign*r*.75,s*r*.49,r*.33],
        [front,sign*r*1.18,s*r*.55,r*.23],[front+.003,sign*r*1.21,s*r*.54,r*.07]], .92, .91);
      g.sweep([[x,sign*r*.72,s*r*.47,r*.26],
        [back+.002,sign*r*.94,s*r*.53,r*.2],[back-.002,sign*r*.92,s*r*.54,r*.06]], .95, .77);
    }
    const broad = rank >= 8 && rank <= 18;
    const w = r * (broad ? .48 : .33);
    g.sweep([[start,sign*arch,0,w],[foot-run*.42,sign*(arch*.54+h*.46),0,w*.73],
      [foot-run*.76,sign*(arch*.15+h*.85),0,w*.47],[foot-run,sign*h,0,.00085]], .53);
  }

  for (const s of [-1, 1]) {
    // 侧脊。尾柄中央 V34 的横向隆起最宽。
    const keel = rank < 32 || rank > 36 ? 0 : [.005,.014,.019,.015,.006][rank-32];
    g.sweep([[front-.001,0,s*r0*.78,.0024],
      [x,0,s*r*.78,.0033],[back+.001,0,s*r1*.79,.0021]], 1.33, .82);
    if (keel) {
      g.sweep([[front-.001,0,s*r0*.73,.0006],[x+.003,0,s*(r*.78+keel*.34),.003],
        [back+.004,0,s*(r1*.77+keel*.38),.0028],[back,0,s*r1*.91,.0008]], 1.5 + keel * 150, .8, 10);
    }
    if (rank < 2 || rank > 18) continue;
    const u = (rank - 2) / 16, breadth = .124 - .077 * u * u;
    // 前部成对的肋骨包住腹腔，向后逐渐变细、倾斜并缩短。
    const extent = .215 - .062 * u, run = .061 + .105 * u;
    const origin = [x,-r*.38,s*r*.64];
    g.sweep([[...origin,.006],[x-.012,-.033,s*breadth*.63,.0046],
      [x-run*.34,-extent*.43,s*breadth,.0035],
      [x-run*.67,-extent*.79,s*breadth*.68,.0023],
      [x-run,-extent,s*breadth*.16,.00075]], .8, .97);
    if (rank <= 12) g.sweep([[...origin,.0031],
      [x-.06,-.018,s*breadth*.92,.0024],[x-.181,-.039-.039*u,s*breadth,.00065]], .82, .82);
  }
}

// 尾杆以及上下分开的尾下骨板，后缘承接尾鳍条。
export function buildHypurals(g, fin) {
  const { gap, radius } = JOINTS[12];
  const pivot = BODY[13][1], root = pivot - gap / 2;
  g.sweep([[-.787,0,0,.008],[pivot + gap/2,0,0,radius*.86]], 1/.86, .9, 12);
  fin.sweep([[root,0,0,radius*.86],[root-.004,0,0,.005],[root-.009,0,0,.001]], 1/.86, .86, 12);
  g.sweep([[-.763,0,0,.008],[-.788,.005,0,.01],[-.82,.014,0,.004]], .62);
  for (const s of [-1, 1]) {
    const y = h => .004 + h * s;
    fin.sweep([[root-.004,0,0,.004],[root-.006,s*.018,0,.003],[root-.01,s*.045,0,.001]], .7, .94);
    g.plate([[-.764,y(.002),0],[-.775,y(.024),0],[-.795,y(.059),0],
      [-.811,y(.062),0],[-.828,y(.036),0],[-.841,y(.005),0],[-.803,y(.002),0]],
      [-.797,y(.022),0], .006);
    for (let i = 0; i < 5; i++) {
      g.sweep([[-.775,y(.006),0,.004],[-.797,y(.012+.006*i),0,.003],
        [-.835+.007*i,y(.007+.013*i),0,.001]], .92, 1.1);
    }
  }
}
