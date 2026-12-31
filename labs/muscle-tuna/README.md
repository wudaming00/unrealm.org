# 肌肉驱动的金枪鱼

同一条太平洋蓝鳍金枪鱼，两种游法。一边播放原模型自带的动画，另一边由 11 对躯干肌、鳍部控制和水动力共同驱动。两边使用同一个 `bluefin-tuna-v3-lod2.glb`，保留原始贴图和绑定。实验只在 `labs/muscle-tuna/` 目录内运行。

## 先看效果

在仓库根目录运行以下命令。依赖使用仓库已有的 three.js 0.180.0。

```sh
npm ci
node labs/muscle-tuna/fetch-model.mjs   # 从 unrealm-assets 取模型并核对 SHA-256
npx serve .                             # 打开 /labs/muscle-tuna/
```

进入页面后，原动画在上方或左侧，肌肉驱动的鱼在下方或右侧。两边按相同顺序获得相对方位与距离一致的猎物，各自捕获后才切换目标。

- **外皮与肌肉**　点水面重新放置猎物，点鱼施力，拖动旋转视角。切换“鳍控”会关闭或恢复额外的鳍部动作、尾腱力矩和鳍部水动力，保留原有躯干肌和被动尾部。
- **骨骼**　原动画显示控制点，肌肉鱼显示解剖近似。点脊柱或用菜单选定关节，“看局部”对准两侧骨面，“放大”隐藏另一条鱼。自动模式选弯曲角占上限比例最高的关节。
- **受力**　选好关节，打开“慢放”，点“推一把”。推力施加在该连接后方的体段。内侧间隙随弯曲变窄，橙色标出进入渐进抗弯区的连接。可随时暂停、拖动查看。

## 骨架与活动范围

[太平洋蓝鳍金枪鱼幼鱼的 CT 图](https://ctseibutsu.jp/ex/maguro.html)用来核对颅骨、眼眶、颌、鳃弓、肩带和脊柱的相对位置。椎序和形状参考了[大西洋蓝鳍金枪鱼骨骼照片](https://pure.rug.nl/ws/portalfiles/portal/232299683/Intl_J_of_Osteoarchaeology_2022_Andrews_Length_estimation_of_Atlantic_bluefin_tuna_Thunnus_thynnus_using_vertebrae.pdf#page=5)和[金枪鱼属椎骨辨识图谱](https://cris.unibo.it/retrieve/e1dcb33a-2fc2-7715-e053-1705fe0a6cc9/oa3092-sup-0002-appendix2.pdf)。这里用程序生成三维近似，没有逐层分割 CT 或导入扫描网格。

| 可见部位 | 运动方式 |
| --- | --- |
| V1 | 随头骨运动 |
| V2–31 | 每三节共用一个躯干运动段，前部有成对弯曲的肋骨，血棘从前倾逐渐转向后倾 |
| V32–36 | 尾柄中段作为整体运动，骨突向后平卧，横向隆起在 V34 最宽 |
| V37–39 | 椎体缩短，连接尾杆和上、下尾下骨板 |
| 尾鳍 | 中央鳍条跟随尾鳍根部，两个鳍叶可收展、弯曲 |

39 节可见椎骨对应 12 处可动的轴向连接，另加 1 处尾鳍根部铰链，共 13 个水平面转角。组内骨缝固定。界面显示每组的相对角度，不能当作单节椎骨的活体活动范围。

[硬骨鱼椎间组织的侧弯试验](https://pmc.ncbi.nlm.nih.gov/articles/PMC3427503/)描述了脊索组织、纤维鞘、韧带等共同作用。[黄鳍金枪鱼的游动研究](https://pubmed.ncbi.nlm.nih.gov/9317308/)和[金枪鱼式游泳的骨骼比较](https://www.nature.com/articles/s41598-023-41812-z)提供了分区依据。这里把骨性结构和软组织的影响简化成端面间隙、抗弯刚度和阻尼。

在 `joints.js` 中，静止间隙为 `g`，有效半宽为 `r`，相对转角为 `q`。内侧间隙按 `g cos(q/2) − 2r sin(|q|/2)` 计算。保留 10% 投影间隙得到模型上限 `2 atan(0.9g / (2r))`。超过上限的 60% 后，附加回复力矩随超出部分的三次方增大，继续弯曲还受到附加阻尼。若一步内将越界，求解器用相反的关节冲量修正整条鱼的速度。渲染与求解共用同一套尺寸。这里不计算逐个骨突碰撞或软组织内部应力。

## 各鳍如何发力

- 左右胸鳍独立收展，阻力差参与转向。腹鳍和第一背鳍随速度与转向收展。第二背鳍和臀鳍用有充放延迟的控制量近似[肌肉与液压协同](https://pmc.ncbi.nlm.nih.gov/articles/PMC5833934/)。
- 17 枚小离鳍分别响应所在体段的左右肌群和横向水流，改变局部侧向投影面积。[小离鳍运动与水动力研究](https://pmc.ncbi.nlm.nih.gov/articles/PMC7211474/)提供了定性参考。
- 后部三对躯干肌的兴奋用于估计左右尾腱的张力，给尾柄和尾鳍施加力矩。尾鳍叶收展会改变有效面积。形态参考[太平洋蓝鳍金枪鱼肌肉解剖](https://pubmed.ncbi.nlm.nih.gov/24186153/)，传力参考[金枪鱼尾腱研究](https://pubmed.ncbi.nlm.nih.gov/12485695/)及[对传力路径的进一步研究](https://pubmed.ncbi.nlm.nih.gov/32196408/)。局部肌束按功能分组，可见的每条肌束没有独立求解肌纤维动力学。

体长、控制骨位置和体段外形取自 v3 模型。端面尺寸、保留间隙比例、肌力、力臂、鳍部响应和水动力系数均为演示调校值。鱼只能在水平面游动。更换鱼种或体长时需要重新测量和调参。

## 接到自己的 three.js 场景

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MuscleFish, brain } from './creature.js';
import { bindBones } from './bind.js';

const { scene: tuna } = await new GLTFLoader().loadAsync('bluefin-tuna-v3-lod2.glb');
const apply = bindBones(tuna);            // 要在播放任何动画之前调用
const fish = new MuscleFish();
let signal = { drive: 1, turn: 0 }, acc = 0, think = 0;

function update(dt, prey) {               // 每帧调用；prey = { x, y }
  acc += Math.min(dt, 0.05);
  while (acc >= 0.002) {                  // 物理固定 2 毫秒一步
    if ((think -= 0.002) <= 0) { think = 0.05; signal = brain(fish, prey); }
    fish.step(0.002, signal.drive, signal.turn);
    acc -= 0.002;
  }
  apply(fish);
}
```

- `fish.x` 对应 three.js 的 x，`fish.y` 对应 −z，单位为米。高度由 `tuna.position.y` 设定。
- 也可直接传入 `drive`（0 到 1）和 `turn`（−1 到 1，左为正）。
- `fish.poke(节, 方向)` 往左或往右推，方向为 1 或 −1。`fish.setFinControl(false)` 关闭鳍控。

## 验证

先按上面的步骤下载并校验模型，再从仓库根目录运行。缺少模型时，依赖 GLB 的两个测试会明确显示跳过。

```sh
node --test labs/muscle-tuna/test/*.test.mjs
node labs/muscle-tuna/test/measure.mjs
node labs/muscle-tuna/test/hunt.mjs
# 可选，MuJoCo 仅用于离线对照
npm install --no-save --package-lock=false @mujoco/mujoco@4.2.0
node labs/muscle-tuna/test/crosscheck.mjs
node labs/muscle-tuna/test/crosscheck.mjs --passive
```

- 30、60、120 fps 下各模拟 60 秒，自动追猎分别为原动画 31 次、肌肉鱼 23 次。另两组随机目标均捕获 8/8。每 5 秒持续施力的 16 组测试中，15 组在 80 秒内完成，有一组捕获 4/8。关掉大脑后为 0/8。
- 满驱动直游约 1.13 个体长/秒，尾鳍根部左右峰峰值约 0.157 个体长。交替施加四倍推力时，检验全部关节的间隙与极限，停止干扰后检查能否重新捕获猎物。
- MuJoCo 4.2 与页面求解器以 0.5 ms 步长运行 6 秒。两边根据各自状态计算相同的水动力、非线性抗弯和鳍部反馈。每秒采样的位置差最大约 13.1 mm，关闭鳍控时约 13.4 mm。这个对照检查数值一致性。极限冲量另有压力测试，生物学准确度仍需活体数据验证。

## 许可

Pacific bluefin tuna v3 由 Unrealm 制作，采用 CC BY-NC 4.0 许可。three.js r180 采用 MIT 许可。
