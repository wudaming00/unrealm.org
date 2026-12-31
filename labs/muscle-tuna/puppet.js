// 原来的那条鱼：动作全是模型自带的动画片段。往哪游由下面这段简单程序决定，身体怎么弯由片段决定。
import { AnimationMixer } from 'three';

export const CLIPS = [['Cruise', '巡游'], ['CruiseFast', '快游'], ['Glide', '滑行'], ['TurnLeft', '左转'], ['TurnRight', '右转'], ['Rush', '冲刺']];
const SPEED = 2.28;
// 自动追猎的最小转弯半径要小于大脑预留的 2 米，给转向响应留一点余量。
const AUTO_TURN = 1.4, MANUAL_TURN = 0.62;
export const PIVOT = 0.15;       // 绕模型的这个位置转身
// 手动点了某一段时，程序让整条鱼怎么走：[快慢, 转向]
const MANUAL = { Cruise: [0.5, 0], CruiseFast: [1, 0], Glide: [0, 0], TurnLeft: [0.8, 1], TurnRight: [0.8, -1], Rush: [1.7, 0] };

export class Puppet {
  constructor(root, clips) {
    this.mixer = new AnimationMixer(root);
    this.actions = {};
    for (const c of clips) { const a = this.actions[c.name] = this.mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); }
    this.reset();
  }
  reset(x = 0, y = 0, heading = 0) {
    Object.assign(this, { x, y, heading, makeRoomFor: null, speed: SPEED, turn: 0, side: 0, now: 'CruiseFast', held: 0, manual: '' });
    for (const n in this.actions) this.actions[n].setEffectiveWeight(n === this.now ? 1 : 0);
  }
  nose() { return [this.x + (1 - PIVOT) * Math.cos(this.heading), this.y + (1 - PIVOT) * Math.sin(this.heading)]; }
  course() { return this.heading; }

  // 手动选一段；空字符串 = 交还给程序，自动追猎物
  pick(name) { this.manual = name; if (name) { this.now = name; this.held = 0; } }

  // 被推：程序把整条鱼往旁边挪，片段照播
  poke(seg, side) { this.side += side * 1.9; }

  step(dt, drive, turn) {
    if (this.manual) [drive, turn] = MANUAL[this.manual];
    this.turn += (turn - this.turn) * Math.min(1, dt * (this.manual ? 3 : 8));
    this.speed += (SPEED * (0.55 + 0.45 * drive) - this.speed) * Math.min(1, dt * 2);
    this.heading += this.turn * (this.manual ? MANUAL_TURN : AUTO_TURN) * dt;
    this.side *= Math.exp(-dt / 0.3);
    const c = Math.cos(this.heading), s = Math.sin(this.heading);
    this.x += (this.speed * c - this.side * s) * dt; this.y += (this.speed * s + this.side * c) * dt;

    const want = this.manual || (Math.abs(this.turn) > 0.45 ? (this.turn > 0 ? 'TurnLeft' : 'TurnRight') : drive > 0.8 ? 'CruiseFast' : 'Cruise');
    this.held += dt;
    if (want !== this.now && this.held > 0.5) { this.now = want; this.held = 0; }
    let sum = 0;
    for (const n in this.actions) { // 片段之间淡入淡出
      const a = this.actions[n], w = a.getEffectiveWeight(), t = n === this.now ? 1 : 0;
      const v = w + Math.max(-dt / 0.35, Math.min(dt / 0.35, t - w)); a.setEffectiveWeight(v); sum += v;
    }
    for (const n in this.actions) this.actions[n].setEffectiveWeight(this.actions[n].getEffectiveWeight() / (sum || 1));
    this.mixer.update(dt);
  }
}
