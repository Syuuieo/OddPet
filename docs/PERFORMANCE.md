# 1.1.1 Mac 卡顿修复

## 原因与改动

1.1.0 为头部/眼神新增了全身网格，每个三角形都通过 Canvas 2D 的 save → clip → transform → drawImage → restore 单独绘制。Hello Kitty 和奶蛙每帧产生 1,616 次贴图绘制，双手也反复从整张高分辨率透明图中裁取。JS 提交指令的时间只有几毫秒，但实际绘图/合成排队导致屏幕帧间隔超过 300ms。旧猪猪侠的身体只需一次 drawImage，开销更小。

1.1.1 使用 WebGL 一次提交完整网格；每张纹理在缓存有效期间只上传一次，UV、索引和缓冲区复用。身体和双手分别合成到原来的 Canvas，主画布每帧仅两次贴图绘制，键盘和文字继续使用现有 2D 渲染。形变坐标、按键落点、隐私动作、连击和眼神/头部跟随保持一致。透明纹理使用预乘 alpha。GPU 上下文丢失后回退到 2D，恢复时重建纹理和缓冲区；缓存数量有上限，切换角色不会不断积累 GPU 资源。

WebGL 参考：[Khronos WebGL 1.0 规范](https://registry.khronos.org/webgl/specs/latest/1.0/)。同步合成在当前绘制调用内完成，`preserveDrawingBuffer` 保持关闭。

## 原生 WebKit 实测

同一台 Mac，420 × 440 逻辑尺寸、Retina 840 × 880 像素，真实 requestAnimationFrame 循环，鼠标移动和连续打字同时运行。比较同一角色升级前后的 renderer。不是浏览器手动逐帧截图计时，也不是 JS 提交指令耗时推算帧率。系统其他应用没有因测试被退出。

| 角色 | 1.1.0 平均帧率 | 1.1.1 平均帧率 | 1.1.1 帧间隔 P95 |
| --- | ---: | ---: | ---: |
| 猪猪侠（Friends 版） | 5.7 fps | 57.9 fps | 19 ms |
| Hello Kitty | 3.1 fps | 60.0 fps | 18 ms |
| 奶蛙 | 3.2 fps | 60.0 fps | 18 ms |

升级前每角色丢弃预热后记录 27 个帧间隔；升级后持续回放每角色记录 329 个有效帧间隔。结果对应此次测试的显示、负载和窗口尺寸，不保证所有机器或尺寸固定 60 fps。

原始数据与可复现脚本在 `qa/performance/`：`before.json`、`after-sustained.json`、`Benchmark.swift`、`benchmark.js` 和 `benchmark-long.js`。旧猪猪侠参考项只替换回旧的身体绘制方法，不将其数值当作已发布原应用的完整性能测试。

## 检查

- TypeScript/Vite、Tauri arm64 Release 构建。
- 7 项按键、IK、头眼跟随单元测试。
- 3 个角色 × 65/108 布局的键鼠同时操作、隐私模式、开关恢复和保存。
- Retina 尺寸、WebGL 不可用、GPU 上下文丢失/恢复检查。
- 实际渲染器的动画回放、按键和转头极值截图；角色纹理、透明背景和键盘/手臂遮挡顺序检查。
