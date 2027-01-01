// 画面和操作。物理、肌肉、脊髓、大脑在 creature.js；原来那条鱼的播放程序在 puppet.js。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BODY, NB, NM } from './creature.js';
import { createSwimmer, Pursuit, STEP } from './pursuit.js';
import { Puppet, CLIPS, PIVOT } from './puppet.js';
import { buildSkeleton, buildRig } from './skeleton.js';
import { bindBones } from './bind.js';
import { jointPanel } from './joint-panel.js';

const $ = id => document.getElementById(id);
const JOINT0 = BODY[0][1], MODEL_BYTES = 3533424;
const at = (x, y, up = 0) => new THREE.Vector3(x, up, -y);        // 物理平面 (x 前, y 左) → 三维 (y 朝上)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- 载入模型 ---------- */
const loadModel = progress => new Promise((ok, fail) => new GLTFLoader().load('bluefin-tuna-v3-lod2.glb', ok, e => progress(e.loaded), fail));
function cloneModel(src) {
  const copy = src.clone(true), bones = {}, a = [], b = [];
  copy.traverse(o => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) b.push(o); });
  src.traverse(o => { if (o.isSkinnedMesh) a.push(o); });
  b.forEach((m, i) => m.bind(new THREE.Skeleton(a[i].skeleton.bones.map(q => bones[q.name]), a[i].skeleton.boneInverses), a[i].bindMatrix));
  return copy;
}

/* ---------- 海 ---------- */
function makeEnvironment(renderer) {
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 24), p = g.attributes.position, col = new Float32Array(p.count * 3);
  const top = new THREE.Color(0xf4ffff), mid = new THREE.Color(0x57c3c9), low = new THREE.Color(0xb8a87f), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; c.copy(mid).lerp(y > 0 ? top : low, Math.abs(y) ** 0.7).toArray(col, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0.04); pm.dispose(); return rt.texture;
}
const FLOOR = -1.5, clock = { value: 0 };
function makeFloor() {
  const m = new THREE.MeshLambertMaterial();
  m.onBeforeCompile = s => {
    s.uniforms.uT = clock;
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = `varying vec3 vW; uniform float uT;
      float h1(vec2 p){ p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
      float ridge(vec2 p){ return 1.0 - abs(2.0 * vn(p) - 1.0); }
    ` + s.fragmentShader.replace('#include <map_fragment>', `
      vec2 p = vW.xz + 200.0;
      float patchy = vn(p * 0.55) * 0.6 + vn(p * 1.7) * 0.4;
      float ripple = sin(p.x * 5.5 + p.y * 2.4 + 3.2 * vn(p * 0.8)) * 0.5 + 0.5;
      vec3 sand = mix(vec3(0.62, 0.74, 0.60), vec3(0.80, 0.80, 0.60), patchy) * (0.90 + 0.12 * ripple);
      sand = mix(sand, vec3(0.13, 0.42, 0.38), smoothstep(0.56, 0.78, vn(p * 0.42 + 9.0)) * 0.75);
      vec2 q = p + 0.4 * vec2(vn(p * 1.2 + uT * 0.35), vn(p * 1.2 - uT * 0.3 + 7.0));
      float light = pow(ridge(q * 0.95 + uT * 0.10) * ridge(q * 1.5 - uT * 0.13 + 3.1), 5.0);
      diffuseColor.rgb = mix(sand, vec3(0.05, 0.56, 0.60), 0.42) + light * vec3(0.38, 0.42, 0.34);`);
  };
  const f = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), m); f.position.y = FLOOR; f.receiveShadow = true; return f;
}

/* ---------- 看得见的肌肉和神经（示意；骨骼在 skeleton.js） ---------- */
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function bar(mesh, i, a, b, r) {
  const d = b.clone().sub(a), l = d.length(); q4.setFromUnitVectors(UP, d.divideScalar(l || 1));
  mesh.setMatrixAt(i, m4.compose(a.clone().add(b).multiplyScalar(0.5), q4, s3.set(r, l, r)));
}
class Insides {
  constructor() {
    this.group = new THREE.Group();
    const inst = (g, m, n) => { const x = new THREE.InstancedMesh(g, m, n); x.frustumCulled = false; this.group.add(x); return x; };
    // 肌节：像鱼肉那样的“人”字形薄片，收缩时变短、变粗、变红
    const pod = new THREE.SphereGeometry(1, 16, 12), p = pod.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.45 - 1.1 * Math.abs(p.getY(i)) ** 1.3);
    pod.computeVertexNormals();
    this.muscles = inst(pod, new THREE.MeshStandardMaterial({ roughness: 0.5 }), 2 * NM);
    this.cord = inst(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshBasicMaterial(), NM + 1);
    this.nerves = inst(new THREE.CylinderGeometry(1, 1, 1, 5), new THREE.MeshBasicMaterial(), 2 * NM);
    this.brain = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffd23e, emissive: 0xb07a00, roughness: 0.4 }));
    this.group.add(this.brain);
    this.rest = new THREE.Color(0xdca79a); this.hot = new THREE.Color(0xe01420); this.dim = new THREE.Color(0xc9bd85); this.lit = new THREE.Color(0xfff04a); this.c = new THREE.Color();
  }
  update(f) {
    const { px, py, cos, sin, h, w, act, nerve } = f;
    const cordAt = j => j < 0 ? at(px[0] + 0.24 * cos[0], py[0] + 0.24 * sin[0], 0.05) : at(px[j + 1], py[j + 1], 0.025 + 0.06 * h[j + 1]);
    for (let j = 0; j < NM; j++) {
      const m = f.muscle[j], a = j, b = j + 1, jx = px[b], jy = py[b], hh = (Math.max(h[a], a ? 0 : h[1]) + h[b]) / 2, ww = ((a ? w[a] : w[1]) + w[b]) / 2;
      const s0 = cordAt(j);
      for (let side = 0; side < 2; side++) {
        const e = side ? -1 : 1, i = 2 * j + side, off = 0.6;
        const ax = jx + m.a * cos[a] - e * off * ww * sin[a], ay = jy + m.a * sin[a] + e * off * ww * cos[a];
        const bx = jx - m.b * cos[b] - e * off * ww * sin[b], by = jy - m.b * sin[b] + e * off * ww * cos[b];
        const l = Math.hypot(ax - bx, ay - by), mid = at((ax + bx) / 2, (ay + by) / 2);
        q4.setFromAxisAngle(UP, Math.atan2(ay - by, ax - bx));
        this.muscles.setMatrixAt(i, m4.compose(mid, q4, s3.set(l * 0.53, hh * 0.68, ww * 0.27 * (1 + 0.5 * act[i]))));
        this.muscles.setColorAt(i, this.c.copy(this.rest).lerp(this.hot, act[i] ** 0.7));
        bar(this.nerves, i, s0, mid.clone().lerp(s0, 0.35).setY(0.45 * hh), 0.004 + 0.005 * nerve[i]);
        this.nerves.setColorAt(i, this.c.copy(this.dim).lerp(this.lit, nerve[i] ** 0.6));
      }
      bar(this.cord, j, cordAt(j - 1), s0, 0.009);
      this.cord.setColorAt(j, this.c.copy(this.dim).lerp(this.lit, Math.max(nerve[2 * j], nerve[2 * j + 1]) ** 0.6));
    }
    bar(this.cord, NM, cordAt(NM - 1), at(px[12], py[12], 0.02), 0.006); this.cord.setColorAt(NM, this.dim);
    this.brain.position.copy(cordAt(-1)); this.brain.rotation.y = f.th[0]; this.brain.scale.set(0.06, 0.036, 0.036);
    for (const o of [this.muscles, this.cord, this.nerves]) { o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
  }
}

/* ---------- 一片海 + 一条鱼 ---------- */
class World extends Pursuit {
  constructor(view, fish, model, env) {
    super(fish);
    Object.assign(this, { view, model, trail: [], arrowT: 9, span: 3.9, want: 3.9 });
    const s = this.scene = new THREE.Scene(); s.environment = env; s.environmentIntensity = 0.75; s.background = new THREE.Color(0x3aaab0);
    this.camera = new THREE.PerspectiveCamera(28, 1, 1, 60);
    s.add(this.floor = makeFloor(), new THREE.HemisphereLight(0xe8fdff, 0xbfae7c, 1.3));
    const sun = this.sun = new THREE.DirectionalLight(0xfff6df, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5;
    Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 14 }); s.add(sun, sun.target, model);
    model.traverse(o => { if (o.isSkinnedMesh) { o.frustumCulled = false; o.castShadow = true; } });

    const p = this.preyMesh = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: 0xffa51f, roughness: 0.35, emissive: 0x6b3200 });
    const pb = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), gold), pt = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.1, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.3), gold);
    pb.scale.set(0.15, 0.055, 0.04); pt.position.x = -0.17; pb.castShadow = true;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
    p.add(pb, pt); s.add(p, this.ring);

    const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.arrow = new THREE.Group(); this.arrow.add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 10).rotateZ(-Math.PI / 2).translate(-0.4, 0, 0), white), new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 14).rotateZ(-Math.PI / 2).translate(-0.1, 0, 0), white));
    this.arrow.visible = false; s.add(this.arrow);

    this.TN = 90; const g = new THREE.BufferGeometry(), ix = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.TN * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.TN * 8).fill(1), 4));
    for (let i = 0; i < this.TN - 1; i++) ix.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    g.setIndex(ix); this.wake = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.wake.frustumCulled = false; s.add(this.wake);

    this.tag = view.querySelector('.tag');
  }
  poke(seg, side) {
    this.fish.poke(seg, side); this.arrowT = 0;
    const f = this.fish, dx = JOINT0 - BODY[seg][1] + (seg ? BODY[seg][2] / 2 : -0.25), hd = f.px ? f.th[seg] : f.heading;
    const [bx, by] = f.px ? [f.px[seg] - f.press[seg] * f.cos[seg], f.py[seg] - f.press[seg] * f.sin[seg]] : [f.x + (JOINT0 - PIVOT - dx) * Math.cos(hd), f.y + (JOINT0 - PIVOT - dx) * Math.sin(hd)];
    const gap = BODY[seg][4] + 0.05; this.arrow.position.copy(at(bx + side * gap * Math.sin(hd), by - side * gap * Math.cos(hd), 0.12)); this.arrow.rotation.y = hd + side * Math.PI / 2;
  }
  follow(dt) {
    super.follow(dt);
    const [x, y] = this.centre();
    const t = this.trail, last = t[t.length - 1]; if (!last || Math.hypot(last[0] - x, last[1] - y) > 0.07) { t.push([x, y]); if (t.length > this.TN) t.shift(); }
    this.arrowT += dt;
  }
  pose() {
    const f = this.fish, hd = f.px ? f.th[0] : f.heading, off = f.px ? JOINT0 : PIVOT;
    this.model.rotation.y = hd; this.model.position.copy(at(f.x - off * Math.cos(hd), f.y - off * Math.sin(hd)));
    const c = at(this.cx, this.cy); this.floor.position.set(c.x, FLOOR, c.z);
    this.sun.target.position.copy(at(...this.centre())); this.sun.position.copy(this.sun.target.position).add(new THREE.Vector3(1.6, 6, -1.4));
    const t = clock.value, p = this.prey; this.preyMesh.position.copy(at(p.x, p.y, 0.05 * Math.sin(t * 3))); this.preyMesh.rotation.y = p.a + 0.35 * Math.sin(t * 5);
    const u = t * 0.8 % 1; this.ring.position.copy(at(p.x, p.y, -0.05)); this.ring.scale.setScalar(0.18 + 0.35 * u); this.ring.material.opacity = 0.9 * (1 - u);
    this.arrow.visible = this.arrowT < 0.45;
    const pos = this.wake.geometry.attributes.position, col = this.wake.geometry.attributes.color, T = this.trail, n = T.length;
    for (let i = 0; i < this.TN; i++) {
      const k = Math.min(i, n - 1), a = T[Math.max(0, k - 1)] ?? [0, 0], b = T[Math.min(n - 1, k + 1)] ?? a, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = T[k] ?? a, wx = -(b[1] - a[1]) / d * 0.022, wy = (b[0] - a[0]) / d * 0.022;
      pos.setXYZ(2 * i, q[0] + wx, -0.35, -(q[1] + wy)); pos.setXYZ(2 * i + 1, q[0] - wx, -0.35, -(q[1] - wy)); col.setW(2 * i, 0.55 * i / this.TN); col.setW(2 * i + 1, 0.55 * i / this.TN);
    }
    pos.needsUpdate = col.needsUpdate = true;
  }
  aim(w, h, az, focus = null) {
    if (this.anatomy) this.inspect(this.camera, w, h, az, focus);
    else this.frame(this.camera, w, h, az, this.span);
  }
  setAnatomy(active) {
    this.anatomy = active;
    this.scene.background.setHex(active ? 0x082938 : 0x3aaab0);
    this.scene.environmentIntensity = active ? 0.45 : 0.75;
    this.model.traverse(m => { if (m.isSkinnedMesh) m.castShadow = !active; });
    const shadow = this.sun.shadow, r = active ? 1.3 : 2.6;
    shadow.normalBias = active ? 0.0015 : 0;
    shadow.bias = active ? -0.00008 : 0;
    Object.assign(shadow.camera, { left: -r, right: r, top: r, bottom: -r });
    shadow.camera.updateProjectionMatrix();
    this.floor.visible = this.preyMesh.visible = this.wake.visible = this.ring.visible = !active;
    this.tag.style.display = active ? 'none' : '';
  }
  label(w, h) { // “猎物”两个字跟着猎物走；出了画面就停在边上指方向
    const v = at(this.prey.x, this.prey.y).project(this.camera); let x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h;
    const X = clamp(x, 34, w - 34), Y = clamp(y, 54, h - 20), out = Math.hypot(x - X, y - Y) > 4;
    this.tag.style.transform = `translate(${X}px, ${out ? Y : Y - 26}px) translate(-50%, -50%)`; this.tag.classList.toggle('out', out);
    if (out) this.tag.firstElementChild.style.transform = `rotate(${Math.atan2(y - Y, x - X)}rad)`;
  }
  // 侧视时点击投影上的关节，避免把接近水平的视线延长到很远的水面上。
  nearestJoint(event) {
    const rect = this.view.getBoundingClientRect(), f = this.fish;
    const x = event.clientX - rect.left, y = event.clientY - rect.top;
    let best = 32, joint = null;
    for (let k = 1; k < NB; k++) {
      const p = f.px ? at(f.px[k], f.py[k]) : this.model.getObjectByName(BODY[k][0]).getWorldPosition(new THREE.Vector3());
      p.project(this.camera);
      const d = Math.hypot(x - (1 + p.x) * rect.width / 2, y - (1 - p.y) * rect.height / 2);
      if (Math.abs(p.z) < 1 && d < best) { best = d; joint = k - 1; }
    }
    return joint;
  }
  pick(nx, ny) { // 屏幕上的点 → 水平面上的位置
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(nx, ny), this.camera); const o = ray.ray.origin, d = ray.ray.direction, k = -o.y / d.y; return [o.x + k * d.x, -(o.z + k * d.z)];
  }
  segmentAt(x, y) { // 点到了鱼身上的哪一节？
    const f = this.fish; let best = null;
    for (let k = 0; k < NB; k++) {
      let cx, cy, th;
      if (f.px) { th = f.th[k]; cx = f.px[k] - f.press[k] * f.cos[k]; cy = f.py[k] - f.press[k] * f.sin[k]; }
      else { th = f.heading; const mx = k ? BODY[k][1] - BODY[k][2] / 2 : 0.71; cx = f.x + (mx - PIVOT) * Math.cos(th); cy = f.y + (mx - PIVOT) * Math.sin(th); }
      const rx = x - cx, ry = y - cy, along = Math.abs(rx * Math.cos(th) + ry * Math.sin(th)), side = -rx * Math.sin(th) + ry * Math.cos(th);
      const d = Math.max(0, along - BODY[k][2] / 2) + Math.max(0, Math.abs(side) - Math.max(BODY[k][4], 0.1)); if (d < 0.12 && (!best || d + along * 0.1 < best.d)) best = { d: d + along * 0.1, seg: k, side: side > 0 ? -1 : 1 };
    }
    return best;
  }
}

/* ---------- 开始 ---------- */
async function start() {
  const canvas = $('sea'), views = [$('viewA'), $('viewB')], notes = document.querySelectorAll('.load');
  const say = t => notes.forEach(n => { n.textContent = t; });
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { say('这台设备打不开 3D 画面（需要 WebGL）'); return; }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.92; renderer.setScissorTest(true);
  let gltf;
  try { gltf = await loadModel(b => say(`正在载入模型 ${(b / 1e6).toFixed(1)} / ${(MODEL_BYTES / 1e6).toFixed(1)} MB`)); } catch (e) { console.error(e); say('没找到模型：先运行 node labs/muscle-tuna/fetch-model.mjs'); return; }
  const env = makeEnvironment(renderer), modelA = gltf.scene, modelB = cloneModel(gltf.scene);

  const puppet = new Puppet(modelA, gltf.animations), fish = createSwimmer();
  const A = new World(views[0], puppet, modelA, env), B = new World(views[1], fish, modelB, env), worlds = [A, B];

  const bind = bindBones(modelB);
  const insides = new Insides(), skeleton = buildSkeleton(modelB), rig = buildRig(modelA);
  B.scene.add(insides.group, skeleton.group); A.scene.add(rig.group);
  const meshes = m => { const r = []; m.traverse(o => { if (o.isSkinnedMesh) r.push(o); }); return r; };
  const glass = (m, base, rim) => {
    const g = m.clone(); g.transparent = true; g.depthWrite = false; g.metalness = 0; g.metalnessMap = null; g.roughness = 0.3; g.envMapIntensity = 0.6;
    g.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float edge = 1.0 - abs(dot(normalize(vViewPosition), normalize(vNormal)));\ndiffuseColor.a *= mix(${base}, ${rim}, edge * edge);\n#include <opaque_fragment>`); };
    g.customProgramCacheKey = () => `glass${base}${rim}`; return g;
  };
  // 只看骨骼时，外皮变成骨头背后的一层深色剪影
  const inner = new THREE.MeshBasicMaterial({ color: 0x276070, side: THREE.BackSide, transparent: true, opacity: 0.43, depthWrite: false });
  const film = new THREE.MeshBasicMaterial({ color: 0x296378, side: THREE.DoubleSide, transparent: true, opacity: 0.18, depthWrite: false });
  const skins = [...meshes(modelA).map(o => ({ o, right: false })), ...meshes(modelB).map(o => ({ o, right: true }))].map(({ o, right }) => {
    const m = o.material, eye = /Hard/.test(m.name), fin = /Fins/.test(m.name);
    return { o, eye, skin: m, muscle: !right || eye ? m : fin ? glass(m, '0.35', '0.6') : glass(m, '0.10', '0.75'), bone: fin ? film : inner };
  });

  /* 下方的两条状态 */
  $('clips').innerHTML = [['', '自动'], ...CLIPS].map(([n, zh]) => `<button type="button" id="clip-${n || 'auto'}" data-n="${n}"><i></i><span>${zh}</span></button>`).join('');
  const chips = [...$('clips').children];
  chips.forEach(c => { c.onclick = () => { puppet.pick(c.dataset.n); if (!running) play(true); dirty = true; }; });
  for (const id of ['left', 'right']) $(id).innerHTML = '<i></i>'.repeat(NM);
  const cells = [$('left'), $('right')].map(e => [...e.children]);
  const finMeters = ['left', 'right', 'dorsal', 'fan'].map(key => [key, $('fin-' + key)]);
  const tint = a => { const t = clamp(a, 0, 1) ** 0.7; return `rgb(${Math.round(72 + 183 * t)},${Math.round(104 - 14 * t)},${Math.round(112 - 36 * t)})`; };
  function status() {
    chips.forEach(c => { const n = c.dataset.n, a = puppet.actions[n], on = puppet.now === n; c.classList.toggle('on', on); c.setAttribute('aria-pressed', (puppet.manual || '') === n); if (a) c.firstElementChild.style.transform = `scaleX(${on ? (a.time / a.getClip().duration) % 1 : 0})`; });
    $('drive').style.transform = `scaleX(${B.drive})`; const t = B.turn; $('turn').style.transform = `translateX(${t > 0 ? -100 * t : 0}%) scaleX(${Math.abs(t)})`;
    for (let j = 0; j < NM; j++) for (let s = 0; s < 2; s++) cells[s][j].style.background = tint(fish.act[2 * j + s]);
    for (const [key, meter] of finMeters) meter.style.transform = 'scaleX(' + (fish.fins?.[key] ?? 0) + ')';
  }

  /* 操作：两边总是一起 */
  let az = 0, running = !matchMedia('(prefers-reduced-motion: reduce)').matches, rate = 1, mode = 'muscle', side = 1, dirty = true;
  const press = (id, on) => $(id).setAttribute('aria-pressed', on);
  const poke = (seg, s) => { worlds.forEach(w => w.poke(seg, s)); if (!running) play(true); };
  function play(on) { running = on; $('play').textContent = on ? '暂停' : '播放'; dirty = true; }
  const joints = jointPanel(fish, () => { dirty = true; });
  const sideCamera = B.camera;
  const hint = $('hint').textContent;
  let boneAz = 0;
  const SAY = { skin: ['播放存好的动作', '肌肉驱动游动'], muscle: ['播放存好的动作', '肌群发力，尾腱传力'], bone: [`模型里的 ${rig.count} 个控制点`, '39 节椎骨 · 13 处活动连接'] };
  function look(m) {
    mode = m; dirty = true;
    joints.show(mode === 'bone');
    $('hint').textContent = mode === 'bone' ? '点脊柱选关节，点角度切换俯视，左右拖动转视角。' : hint;
    worlds.forEach(w => {
      w.setAnatomy(m === 'bone');
      w.want = m === 'skin' ? 4.6 : 3.9;
    });
    insides.group.visible = m === 'muscle'; skeleton.group.visible = m !== 'skin'; rig.group.visible = m === 'bone';
    const c = skeleton.cranium.material; c.transparent = m === 'muscle'; c.opacity = m === 'muscle' ? 0.35 : 1; c.depthWrite = m !== 'muscle'; c.needsUpdate = true;
    skins.forEach(s => { s.o.material = s[m]; s.o.visible = !(s.eye && m === 'bone'); });
    views.forEach((v, i) => { v.querySelector('small').textContent = i && !fish.fins && m !== 'bone' ? '躯干发力，尾部随动' : SAY[m][i]; });
    for (const b of $('mode').children) b.setAttribute('aria-pressed', b.dataset.m === m);
  }
  $('push').onclick = () => { poke(mode === 'bone' ? joints.joint + 1 : 3, side); side = -side; };
  $('slow').onclick = () => { rate = rate === 1 ? 0.2 : 1; press('slow', rate !== 1); };
  for (const b of $('mode').children) b.onclick = () => look(b.dataset.m);
  $('play').onclick = () => play(!running);
  $('fin-toggle').disabled = false;
  $('fin-toggle').onclick = () => {
    fish.setFinControl(!fish.fins);
    press('fin-toggle', !!fish.fins);
    $('fin-toggle').textContent = fish.fins ? '鳍控 · 开' : '鳍控 · 关';
    look(mode);
  };
  look('muscle'); play(running); document.querySelectorAll('.bar button').forEach(b => { b.disabled = false; });

  worlds.forEach(w => {
    let down = null; const v = w.view;
    v.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, az: mode === 'bone' ? boneAz : az, t: e.timeStamp, moved: false }; });
    addEventListener('pointermove', e => {
      if (!down) return;
      const dx = e.clientX - down.x;
      if (Math.abs(dx) > 8) down.moved = true;
      if (!down.moved) return;
      if (mode === 'bone' && w === B && joints.measuring) joints.leaveOverhead();
      if (mode === 'bone') boneAz = down.az - dx * 0.008;
      else az = down.az - dx * 0.008;
      dirty = true;
    });
    addEventListener('pointercancel', () => { down = null; });
    addEventListener('pointerup', e => {
      if (!down) return; const d = down; down = null; if (d.moved || Math.abs(e.clientY - d.y) > 10 || e.timeStamp - d.t > 600) return;
      if (mode === 'bone') {
        const joint = w.nearestJoint(e);
        if (joint !== null) joints.select(joint);
        return;
      }
      const r = v.getBoundingClientRect(), [x, y] = w.pick((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), hit = w.segmentAt(x, y);
      if (hit) return poke(hit.seg, hit.side);
      const [cx, cy] = w.centre(), dist = Math.hypot(x - cx, y - cy), bearing = Math.atan2(y - cy, x - cx) - w.fish.course();
      worlds.forEach(o => o.placePrey(bearing, dist)); dirty = true;
    });
  });

  function draw() {
    const box = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(box.width * dpr) || canvas.height !== Math.round(box.height * dpr)) { renderer.setPixelRatio(dpr); renderer.setSize(box.width, box.height, false); }
    bind(fish);
    if (mode === 'muscle') insides.update(fish);
    if (mode === 'bone') joints.update();
    if (mode !== 'skin') skeleton.update(fish, mode === 'muscle', mode === 'bone' ? joints.joint : null);
    for (const w of worlds) {
      const r = w.view.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || !r.width) continue;
      w.span += (w.want - w.span) * 0.12; if (Math.abs(w.want - w.span) > 0.01) dirty = true;
      w.pose();
      if (w === A && mode === 'bone') rig.update();
      if (w === B && mode === 'bone' && joints.focus !== null) w.arrow.visible = false;
      if (w === B && joints.measuring) w.camera = joints.overhead(r.width, r.height);
      else {
        if (w === B) w.camera = sideCamera;
        w.aim(r.width, r.height, mode === 'bone' ? boneAz : az, w === B ? joints.focus : null);
      }
      if (mode !== 'bone') w.label(r.width, r.height);
      const y = box.bottom - r.bottom; renderer.setViewport(r.left - box.left, y, r.width, r.height); renderer.setScissor(r.left - box.left, y, r.width, r.height); renderer.render(w.scene, w.camera);
    }
    status();
  }
  let last = performance.now(), acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000) * rate; last = now;
    if (running) {
      clock.value += dt; acc += dt; while (acc >= STEP) { B.step(STEP); acc -= STEP; }
      A.step(dt); A.follow(dt); B.follow(dt); dirty = true;
    }
    if (dirty) { dirty = false; draw(); }
  }
  addEventListener('resize', () => { dirty = true; }); addEventListener('scroll', () => { dirty = true; }, { passive: true });
  notes.forEach(n => n.remove()); requestAnimationFrame(frame);
  window.demo = { A, B, fish, puppet, poke, look, setRate: r => { rate = r; } };
}
start();
