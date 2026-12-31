// Read only the joint hierarchy. No DOM, texture decoders or network needed.
import { existsSync, readFileSync } from 'node:fs';
import { Bone, Group } from 'three';

const path = new URL('../bluefin-tuna-v3-lod2.glb', import.meta.url);
export const requiresModel = { skip: !existsSync(path) && 'run node labs/muscle-tuna/fetch-model.mjs to test the v3 rig' };

export function loadRig() {
  const bytes = readFileSync(path);
  const gltf = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
  const bones = new Set(gltf.skins.flatMap(s => s.joints));
  function node(i) {
    const src = gltf.nodes[i], obj = bones.has(i) ? new Bone() : new Group();
    obj.name = src.name;
    if (src.translation) obj.position.fromArray(src.translation);
    if (src.rotation) obj.quaternion.fromArray(src.rotation);
    if (src.scale) obj.scale.fromArray(src.scale);
    for (const child of src.children ?? []) obj.add(node(child));
    return obj;
  }
  const root = new Group();
  for (const i of gltf.scenes[gltf.scene ?? 0].nodes) root.add(node(i));
  root.updateMatrixWorld(true);
  return root;
}
