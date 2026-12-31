import { MuscleFish, brain, NJ } from '../creature.js';
let z = 5; const rnd = () => (z = (z * 1664525 + 1013904223) >>> 0) / 4294967296;
function run({ push, brainOn = true, n = 8, seed = 5, quiet }) {
  z = seed; const f = new MuscleFish(); f.reset(0, 0, 0, 1.5); const got = []; let prey, t0 = 0, minD = 9;
  const spawn = () => { const c = f.course(), a = c + (rnd() < .5 ? -1 : 1) * (.5 + 1.5 * rnd()), d = 4 + 2.5 * rnd(); prey = { x: f.x + d * Math.cos(a), y: f.y + d * Math.sin(a), a: ((a - c) * 57.3).toFixed(0), d: d.toFixed(1) }; };
  spawn(); let drive = 1, turn = 0, i = 0, big = 0;
  for (; i < 80 / .002 && got.length < n; i++) {
    if (i % 25 === 0) { const b = brain(f, prey); if (brainOn) ({ drive, turn } = b); if (b.dist < .35) { got.push(`${prey.a}deg ${prey.d}m in ${(i * .002 - t0).toFixed(1)}s`); t0 = i * .002; spawn(); } }
    if (push && i % Math.round(push.every / .002) === 0 && i) { const s = i / Math.round(push.every / .002) % 2 ? 1 : -1; f.poke(push.seg, s); }
    f.step(.002, drive, turn); for (let j = 0; j < NJ; j++) big = Math.max(big, Math.abs(f.th[j + 1] - f.th[j]));
    if (!Number.isFinite(f.x)) return 'blew up at ' + i * .002;
  }
  return `${got.length}/${n} in ${(i * .002).toFixed(1)}s, max joint ${(big * 57.3).toFixed(0)} deg` + (quiet ? '' : '\n   ' + got.join(' | '));
}
console.log('plain      ', run({})); console.log('seed 9     ', run({ seed: 9 }));
for (const seg of [0, 1, 3, 5, 7, 9, 11, 13]) console.log('poke every 5s at seg', seg, run({ push: { every: 5, seg }, quiet: 1 }), '|', run({ push: { every: 5, seg }, quiet: 1, seed: 9 }));
console.log('brain off  ', run({ brainOn: false, quiet: 1 }));
for (const seg of [0, 1, 3, 5, 7, 9, 11, 13]) {
  const go = k => { const f = new MuscleFish(); f.reset(0, 0, 0, 2); for (let i = 0; i < 2000; i++) f.step(.002, 1, 0); const a = [f.x, f.y, f.th[0]], n = [-Math.sin(a[2]), Math.cos(a[2])]; if (k) f.poke(seg, 1); const tr = []; for (let i = 0; i < 750; i++) { f.step(.002, 1, 0); if ((i + 1) % 125 === 0) tr.push([(f.px[4] - a[0]) * n[0] + (f.py[4] - a[1]) * n[1], (f.th[0] - a[2]) * 57.3, Math.max(...Array.from({ length: 13 }, (_, j) => Math.abs(f.th[j + 1] - f.th[j]))) * 57.3]); } return tr; };
  const a = go(1), b = go(0); console.log(`poke seg ${seg}`, a.map((v, i) => `${((i + 1) * .25).toFixed(2)}s side ${(v[0] - b[i][0]).toFixed(2)}m turn ${(v[1] - b[i][1]).toFixed(0)} maxjoint ${v[2].toFixed(0)}`).join(' | '));
}
