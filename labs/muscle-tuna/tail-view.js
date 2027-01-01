import { OrthographicCamera, Vector3 } from 'three';

// 俯视时用正交投影，鳍叶离水面高度不同也不会改变测得的水平夹角。
export function tailView(overlay) {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  const element = id => overlay.querySelector('#' + id);
  const label = element('tail-degrees');
  const path = (id, d) => element(id).setAttribute('d', d);
  function dot(id, [x, y]) {
    element(id).setAttribute('cx', x);
    element(id).setAttribute('cy', y);
  }
  return function draw(width, height, a, mode) {
    const [x, y] = a.mid, aspect = width / height;
    const half = Math.max(1.24 / aspect, 0.74);
    camera.left = -half * aspect;
    camera.right = half * aspect;
    camera.top = half;
    camera.bottom = -half;
    camera.updateProjectionMatrix();
    camera.position.set(x, 4, -y);
    camera.up.set(y - a.nose[1], 0, x - a.nose[0]).normalize();
    camera.lookAt(x, 0, -y);
    camera.updateMatrixWorld();

    const project = ([u, v]) => {
      const p = new Vector3(u, 0, -v).project(camera);
      return [(p.x + 1) * width / 2, (1 - p.y) * height / 2];
    };
    const peduncle = mode === 'peduncle';
    const from = project(peduncle ? a.nose : a.mid), to = project(peduncle ? a.mid : a.base);
    const base = project(a.base), tip = project(peduncle ? a.upper : a.middle);
    const direction = ([u, v], [r, s]) => Math.atan2(s - v, r - u);
    const ray = (angle, dist) => [base[0] + dist * Math.cos(angle), base[1] + dist * Math.sin(angle)];
    const ref = direction(from, to), tail = direction(base, tip);
    const length = Math.hypot(tip[0] - base[0], tip[1] - base[1]);
    const r = Math.min(45, 0.6 * length);
    path('reference-line', `M${from} L${to}`);
    path('reference-extension', `M${base} L${ray(ref, length * 1.2)}`);
    path('tail-line', `M${base} L${tip}`);
    path('tail-arc', `M${ray(ref, r)} A${r},${r} 0 0 ${a[mode] < 0 ? 1 : 0} ${ray(tail, r)}`);
    dot('tail-origin', base);
    dot('tail-tip', tip);
    // 标注放在虚线外侧，小屏幕上留出末尾的度数符号。
    const [lx, ly] = ray(ref, r + 27);
    label.setAttribute('x', Math.max(30, Math.min(width - 30, lx)));
    label.setAttribute('y', Math.max(53, Math.min(height - 30, ly + (a[mode] < 0 ? 22 : -11))));
    label.textContent = (Math.abs(a[mode]) * 180 / Math.PI).toFixed(1) + '°';
    return camera;
  };
}
