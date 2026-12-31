import { BODY, MuscleFish, brain } from './creature.js';
import { PIVOT } from './puppet.js';

// 两边使用同一组相对于鱼的方位和距离，各自追到后再放下一只。
const bearings = [0.9, -0.7, 1.15, -1.2, 0.5, -0.95, 1.3, -0.45];
const THINK = 0.05;
export const STEP = 0.002;

export function createSwimmer() {
  const fish = new MuscleFish();
  fish.reset(0, 0, 0, 2.2);
  for (let i = 0; i < 3 / STEP; i++) fish.step(STEP, 1, 0);
  fish.x = BODY[0][1];
  fish.y = 0;
  fish.pose();
  return fish;
}

export class Pursuit {
  constructor(fish) {
    this.fish = fish;
    this.count = 0;
    this.drive = 1;
    this.turn = 0;
    this.placePrey(...this.nextPrey());
    this.cx = this.cy = this.lx = this.ly = this.cvy = 0;
    this.cvx = 2.2;
  }

  centre() {
    const f = this.fish;
    return f.px ? [f.px[4], f.py[4]] : [f.x, f.y];
  }

  nextPrey() {
    const i = this.count++;
    return [bearings[i % bearings.length], 4.2 + (i * 0.37 % 1) * 1.6];
  }

  placePrey(bearing, dist) {
    const a = this.fish.course() + bearing, [x, y] = this.centre();
    this.prey = { x: x + dist * Math.cos(a), y: y + dist * Math.sin(a), a: a + 2 };
    this.think = 0;
  }

  step(dt) {
    // 保留不足一帧的余量，30、60、120 fps 下每秒都做 20 次决策。
    if (this.think <= 1e-9) {
      let b = brain(this.fish, this.prey);
      if (b.dist < 0.42) {
        this.placePrey(...this.nextPrey());
        b = brain(this.fish, this.prey);
      }
      this.drive = b.drive;
      this.turn = b.turn;
      this.think += THINK;
    }
    this.think -= dt;
    this.fish.step(dt, this.drive, this.turn);
  }

  follow(dt) {
    const [x, y] = this.centre(), dx = this.prey.x - x, dy = this.prey.y - y;
    const d = Math.hypot(dx, dy) || 1, k = Math.min(1, dt * 1.2), lead = Math.min(0.25, d * 0.25);
    this.lx += (dx / d * lead - this.lx) * k;
    this.ly += (dy / d * lead - this.ly) * k;
    const ex = x + this.lx - this.cx, ey = y + this.ly - this.cy;
    this.cx += (this.cvx + 2.4 * ex) * dt;
    this.cy += (this.cvy + 2.4 * ey) * dt;
    this.cvx += 1.5 * ex * dt;
    this.cvy += 1.5 * ey * dt;
  }

  // 骨骼视图随鱼转向。默认给整条鱼和鳍尖留边，可单独靠近某个关节看端面。
  inspect(camera, width, height, azimuth, joint = null) {
    const f = this.fish, close = joint !== null && !!f.px;
    const aspect = width / height, tanY = Math.tan(camera.fov * Math.PI / 360);
    const heading = close ? (f.th[joint] + f.th[joint + 1]) / 2 : f.course();
    const az = heading + azimuth, elevation = close ? 1.13 : 0.18;
    const k = close ? joint + 1 : 6;
    const x = f.px ? f.px[k] : f.x - PIVOT * Math.cos(heading);
    const z = f.px ? -f.py[k] : -(f.y - PIVOT * Math.sin(heading));
    const span = close ? Math.max(0.24 / aspect, 0.145)
      : Math.max(2.48 / aspect, 1.39 + 0.64 * Math.abs(Math.sin(azimuth)));
    const d = span / (2 * tanY), reach = d * Math.cos(elevation);
    camera.aspect = aspect;
    camera.near = close ? 0.01 : 1;
    camera.updateProjectionMatrix();
    camera.position.set(x + reach * Math.sin(az), d * Math.sin(elevation), z + reach * Math.cos(az));
    camera.lookAt(x, 0, z);
    camera.updateMatrixWorld();
  }

  frame(camera, width, height, azimuth, span) {
    const elevation = 0.94, aspect = width / height;
    const tanY = Math.tan(camera.fov * Math.PI / 360);
    const distance = Math.max(span / aspect, span * 0.82, 3) / (2 * tanY);

    // 2 米长的模型从取景中心到尾鳍尖约 1.25 米。用较窄方向的视锥
    // 内切球限制跟随偏移，即使被推、转镜头或放大看骨骼也给鱼留出空间。
    const halfAngle = Math.atan(tanY * Math.min(1, aspect));
    const margin = Math.max(0, distance * Math.sin(halfAngle) - 1.3);
    const [x, y] = this.centre(), dx = this.cx - x, dy = this.cy - y;
    const blend = Math.min(1, margin / (Math.hypot(dx, dy) || 1));
    const tx = x + dx * blend, tz = -(y + dy * blend);
    const reach = distance * Math.cos(elevation);
    camera.aspect = aspect;
    camera.near = 1;
    camera.updateProjectionMatrix();
    camera.position.set(tx + reach * Math.sin(azimuth), distance * Math.sin(elevation), tz + reach * Math.cos(azimuth));
    camera.lookAt(tx, 0, tz);
    camera.updateMatrixWorld();
  }
}
