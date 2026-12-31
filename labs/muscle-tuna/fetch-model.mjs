// 从 unrealm-assets 的 Release 取回模型并核对 SHA-256。模型不进这个仓库。
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';

const URL_ = 'https://github.com/wudaming00/unrealm-assets/releases/download/2026.12.29-batch-83/bluefin-tuna-v3-lod2.glb';
const SHA = 'e4f6b2f4e88362715b95ff9207be0994f6711a7d1fdbf024de46957749fe5448';
const bytes = Buffer.from(await (await fetch(URL_)).arrayBuffer());
const got = createHash('sha256').update(bytes).digest('hex');
if (got !== SHA) throw new Error('SHA-256 对不上：' + got);
await writeFile(new URL('./bluefin-tuna-v3-lod2.glb', import.meta.url), bytes);
console.log('ok', bytes.length);
