# 美术素材与角色权利

根目录 MIT 许可适用于本项目的软件代码与文档，不自动覆盖第三方角色形象、商标及独立许可素材。

## 猪猪侠素材

`src/assets/ggbond/*.png`、早期由其导出的应用图标和本项目截图/演示中出现的猪猪侠形象，为本项目制作的 AI 辅助生成同人素材，不是官方提供的角色模型或官方授权素材。

猪猪侠 / GG Bond 的角色名称、形象及相关知识产权属于其各自权利人。本项目与角色权利人不存在官方合作、赞助或授权关系，也不声称通过开源代码向使用者授予这些第三方权利。上述角色美术素材不按根目录 MIT 许可单独授权复用。

如果要制作可独立授权、用于商业分发的衍生桌宠，请替换为你拥有相应权利的角色素材，并更新此说明与来源记录。

## 上游素材

- 大肥鱼运行时 PNG：按同目录 `LICENSE-MIT.txt` 分发。
- 原有猫咪的程序绘图、其余继承代码与上游素材：保留 KuroCat MIT 版权声明，见 `NOTICE.md` 与 `docs/LICENSE-KuroCat.txt`。

版权相关反馈可在仓库提交 Issue，注明涉及的文件、权利依据及期望处理方式；请勿在公开 Issue 中上传私人身份证件。

## Hello Kitty 与奶蛙（Friends 版）

`src/assets/friends/hellokitty.png` 和 `src/assets/friends/naiwa-v2.png` 是通过内置 image_gen 制作的同人角色贴图。Hello Kitty 的角色名称、形象和商标属于 Sanrio 及相关权利人；奶蛙按用户提供的表情包参考图制作，其原始角色/图片权利不由本项目授予。二者均非官方模型、官方授权产品，均不按根目录 MIT 许可单独授权复用。

最终提示词记录在 `art-source/friends-prompts.json`。分层遮罩和网格坐标由项目代码定义，未复制其他桌宠项目的 Hello Kitty 或奶蛙模型。

## 奶蛙动态表情（1.2.0）

`src/assets/naiwa-reactions/*.png` 与 `art-source/naiwa-reactions/*` 为依据用户提供参考图重新制作的 AI 辅助同人素材，沿用上述奶蛙角色权利说明。完整提示词及选用文件记录在 `art-source/naiwa-reactions-prompts.json`。

[yugh6/Naiwa](https://github.com/yugh6/Naiwa) 仅用于了解桌宠动作和视频播放方式。本版本未分发该项目的视频、帧图、素材包或代码；四种身体网格动作与持续键鼠交互由本项目实现。

## 抽象桌宠 / OddPet 图标

`docs/brand/icon.png`、`src-tauri/icons/` 当前图标和 `art-source/brand/` 为本项目设计的原创小怪物形象，使用内置 image_gen 辅助生成；菜单栏版为独立绘制的简化矢量图。与猪猪侠、Hello Kitty、奶蛙等第三方角色无关，按本项目 MIT 许可分发。完整生成提示词见 `art-source/brand/prompts.json`。
