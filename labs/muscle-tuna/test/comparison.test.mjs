import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, Vector3 } from 'three';
import { Puppet, PIVOT } from '../puppet.js';
import { createSwimmer, Pursuit, STEP } from '../pursuit.js';

const camera = new PerspectiveCamera(28, 1, 1, 60);
const point = new Vector3();

function checkFrame(world, w, h, az, span) {
  if (span === 'anatomy') world.inspect(camera, w, h, az);
  else world.frame(camera, w, h, az, span);
  const f = world.fish;
  const [noseX, noseY] = f.nose();
  // Include both fin tips, not just the tail joint. Approximate the
  // animation's lateral sweep without needing a renderer or the GLB.
  const a = f.px ? f.th[13] : f.heading;
  const length = f.px ? f.len[13] : 1 + PIVOT;
  const tx = (f.px ? f.px[13] : f.x) - length * Math.cos(a);
  const ty = (f.px ? f.py[13] : f.y) - length * Math.sin(a);
  function inside(x, y, height) {
    point.set(x, height, -y).project(camera);
    assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && Math.abs(point.z) < 1,
      'fish clipped at ' + w + '×' + h + ': ' + point.toArray());
  }
  inside(noseX, noseY, 0);
  for (const side of f.px ? [0] : [-0.36, 0.36]) {
    for (const height of [-0.38, 0.38]) inside(tx - side * Math.sin(a), ty + side * Math.cos(a), height);
  }
}

for (const fps of [30, 60, 120]) {
  test('both fish keep catching prey at ' + fps + ' fps', t => {
    const a = new Pursuit(new Puppet(new Group(), [])), b = new Pursuit(createSwimmer());
    const dt = 1 / fps;
    let acc = 0;
    for (let i = 0; i < fps * 60; i++) {
      acc += dt;
      while (acc >= STEP) { b.step(STEP); acc -= STEP; }
      a.step(dt);
      a.follow(dt);
      b.follow(dt);
      if (fps === 60) {
        for (const world of [a, b]) {
          checkFrame(world, 390, 240, 0, 3.9);
          checkFrame(world, 618, 504, i * 0.01, 3.2);
          checkFrame(world, 1240, 560, i * 0.03, 'anatomy');
          checkFrame(world, 390, 240, i * 0.03, 'anatomy');
        }
      }
      if (i === fps * 40) {
        assert.ok(a.count - 1 >= 8, 'original fish stuck in the first round');
        assert.ok(b.count - 1 >= 8, 'muscle fish stuck in the first round');
      }
    }
    t.diagnostic('catches in 60 s: original ' + (a.count - 1) + ', muscle ' + (b.count - 1));
  });
}

test('switching between manual turns and automatic pursuit', () => {
  for (const [clip, sign] of [['TurnLeft', 1], ['TurnRight', -1]]) {
    const f = new Puppet(new Group(), []), world = new Pursuit(f);
    f.pick(clip);
    for (let i = 0; i < 120; i++) world.step(1 / 60);
    assert.ok(Math.abs(f.heading - sign * Math.PI / 3) < 0.02);
    f.pick('');
    world.placePrey(-sign * 0.9, 4.2);
    const count = world.count;
    for (let i = 0; i < 600; i++) world.step(1 / 60);
    assert.ok(world.count > count);
  }
});

test('framing survives a push, rotating the camera and portrait/landscape changes', () => {
  for (const fish of [new Puppet(new Group(), []), createSwimmer()]) {
    const world = new Pursuit(fish);
    for (let i = 0; i < 5 / STEP; i++) {
      if (i === 100 || i === 1200) fish.poke(i === 100 ? 0 : 11, 1);
      world.step(STEP);
      if (i % 10) continue;
      world.follow(10 * STEP);
      for (const span of ['anatomy', 3.9, 4.6]) {
        checkFrame(world, 667, 168, i * 0.013, span);
        checkFrame(world, 338, 560, i * 0.013, span);
      }
    }
  }
});
