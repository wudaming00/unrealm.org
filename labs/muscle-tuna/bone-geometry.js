// 每个刚体合成一份带顶点色的网格。骨板用两层带脊的轮廓，骨突和肋骨用变截面扫掠。
import * as THREE from 'three';

const ivory = new THREE.Color(0xead8b3);
const porous = new THREE.Color(0xb4976c);
const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

export class BoneGeometry {
  constructor() {
    this.positions = [];
    this.colors = [];
    this.indices = [];
  }

  vertex(p, light, color = ivory) {
    this.positions.push(p.x, p.y, p.z);
    this.colors.push(color.r * light, color.g * light, color.b * light);
    return this.positions.length / 3 - 1;
  }

  // 相邻两圈顶点间铺面。起点沿截面周向，再沿轴向为正法线。
  join(a, b, n) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      this.indices.push(a + i, a + j, b + i, a + j, b + j, b + i);
    }
  }

  cap(start, n, centre, flip) {
    for (let i = 0; i < n; i++) {
      const a = start + i, b = start + (i + 1) % n;
      this.indices.push(centre, flip ? b : a, flip ? a : b);
    }
  }

  // 沿局部 -x 轴排列的椭圆截面。两端向内凹，端缘较厚，中央有小孔。
  centrum(front, back, r0, r1, height = 0.86) {
    const n = 12;
    const profile = [[0.48, 0.11, 0.34], [0.16, 0.69, 0.58], [0, 1, 0.9],
      [0.035, 1, 1.07], [0.15, 0.9, 0.76], [0.44, 0.66, 0.47],
      [0.74, 0.81, 0.58], [0.94, 1, 1.02], [1, 1, 1],
      [0.86, 0.67, 0.65], [0.52, 0.11, 0.36]];
    const first = this.positions.length / 3;
    for (const [u, scale, tone] of profile) {
      const x = front + (back - front) * u, r = scale * (r0 + (r1 - r0) * u);
      const start = this.positions.length / 3;
      for (let i = 0; i < n; i++) {
        const t = 2 * Math.PI * i / n;
        this.vertex(new THREE.Vector3(x, height * r * Math.sin(t), r * Math.cos(t)), tone);
      }
      if (start > first) this.join(start - n, start, n);
    }
    this.join(this.positions.length / 3 - n, first, n);
  }

  // 每个控制点为 [x, y, z, 半径]。沿曲线平行移动截面，避免细长棘突翻面。
  sweep(points, flat = 1, tone = 1, n = 6) {
    const line = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])));
    const steps = points.length === 2 ? 1 : 4 * (points.length - 1);
    const t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
    const p = new THREE.Vector3(), v = new THREE.Vector3();
    for (let k = 0; k <= steps; k++) {
      const u = k / steps, h = u * (points.length - 1), i = Math.min(Math.floor(h), points.length - 2);
      const r = points[i][3] + (points[i + 1][3] - points[i][3]) * (h - i);
      line.getPoint(u, p);
      line.getTangent(u, t);
      if (!k) b.copy(Math.abs(t.z) < 0.95 ? Z : Y);
      a.crossVectors(b, t).normalize();
      b.crossVectors(t, a).normalize();
      const start = this.positions.length / 3;
      for (let j = 0; j < n; j++) {
        const angle = j * 2 * Math.PI / n;
        v.copy(p).addScaledVector(a, r * Math.cos(angle)).addScaledVector(b, flat * r * Math.sin(angle));
        this.vertex(v, tone * (0.82 + 0.2 * u));
      }
      if (k) this.join(start - n, start, n);
      if (!k || k === steps) this.cap(start, n, this.vertex(p, tone, porous), !k);
    }
  }

  // 鳃盖、颌骨、颅顶、尾下骨等薄骨板。轮廓允许沿 z 方向起伏。
  plate(outline, centre, depth, tone = 1) {
    const n = outline.length, hub = new THREE.Vector3(...centre);
    const points = outline.map(p => new THREE.Vector3(...p));
    const area = THREE.ShapeUtils.area(points);
    if (area < 0) points.reverse();
    const start = this.positions.length / 3;
    for (const [inset, offset, shade] of [[0.18, -0.75, 0.74], [0, -0.18, 0.83], [0, 0.18, 0.87], [0.18, 0.75, 1]]) {
      const ring = this.positions.length / 3;
      for (const p of points) {
        const v = p.clone().lerp(hub, inset);
        v.z += depth * offset;
        this.vertex(v, tone * shade);
      }
      if (ring > start) this.join(ring - n, ring, n);
    }
    this.cap(start, n, this.vertex(hub.clone().setZ(hub.z - depth), tone), true);
    this.cap(start + 3 * n, n, this.vertex(hub.clone().setZ(hub.z + depth), tone), false);
  }

  finish(pivot) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.setIndex(this.indices);
    g.translate(-pivot, 0, 0);
    g.computeVertexNormals();
    return g;
  }
}
