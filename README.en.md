# GGBond Pet · GG Bond and friends

A transparent desktop typing companion based on **[qianyiai/kurocat](https://github.com/qianyiai/kurocat) 4.7.0**. Independently maintained, unofficial fan project, with upstream MIT attribution retained.

**v1.1.1 adds Hello Kitty and Naiwa, cursor-following eyes/head movement, and a Mac rendering performance fix.**

[中文](README.md) · [Download v1.1.1](https://github.com/newsun-boki/GGBond_Pet/releases/tag/v1.1.1) · [Attribution](NOTICE.md) · [Asset terms](ASSET_LICENSE.md)

## Included skins

Ten built-in skins. Switch with the pet’s context menu or the menu-bar/system-tray icon.

| Skin | Preview |
| --- | --- |
| Hello Kitty | <img src="docs/skins/hellokitty.gif" alt="Hello Kitty" width="260"> |
| Naiwa / 奶蛙 | <img src="docs/skins/naiwa.gif" alt="Naiwa / 奶蛙" width="260"> |
| GG Bond / 猪猪侠 | <img src="docs/skins/ggbond.gif" alt="GG Bond / 猪猪侠" width="260"> |
| BigFish / 大肥鱼 | <img src="docs/skins/dafeiyu.gif" alt="BigFish / 大肥鱼" width="260"> |
| Black cat / 小黑猫 | <img src="docs/skins/black.gif" alt="Black cat / 小黑猫" width="260"> |
| Ragdoll / 布偶猫 | <img src="docs/skins/ragdoll.gif" alt="Ragdoll / 布偶猫" width="260"> |
| Orange tabby / 大橘猫 | <img src="docs/skins/orange-tabby.gif" alt="Orange tabby / 大橘猫" width="260"> |
| Calico / 三花猫 | <img src="docs/skins/calico.gif" alt="Calico / 三花猫" width="260"> |
| Tuxedo / 奶牛猫 | <img src="docs/skins/tuxedo.gif" alt="Tuxedo / 奶牛猫" width="260"> |
| Siamese / 暹罗猫 | <img src="docs/skins/siamese.gif" alt="Siamese / 暹罗猫" width="260"> |

## Download and install

No Node.js or Rust installation is needed. Choose an attachment from [v1.1.1 Releases](https://github.com/newsun-boki/GGBond_Pet/releases/tag/v1.1.1), and compare it with the same release's `SHA256SUMS.txt`.

- **Apple Silicon Mac:** `GGBond-Pet-v1.1.1-macos-arm64.dmg` is locally built and checked. Drag **KuroCat-Friends.app** to Applications, then grant Accessibility and Input Monitoring for input from other apps.
- **Intel Mac / Universal:** `GGBond-Pet-v1.1.1-macos-universal.dmg` or `.zip` contains both architectures. CI build-validated; Intel has not been hardware-tested.
- **Windows 10/11 x64:** `...-windows-x64-setup.exe` or `...-windows-x64-portable.zip`. Requires WebView2. CI build-validated, not hardware-tested; unsigned.
- **Linux amd64/arm64:** matching DEB or AppImage. Ubuntu 22.04 build baseline, X11 preferred. CI build-validated, not hardware-tested. Wayland capture and distribution dependencies need separate verification.
- **Browser:** download `GGBond-Pet-preview.html` and open locally; input is limited to that page.

Mac packages are ad-hoc signed, not Apple-notarized. If blocked, use [Apple's per-app approval](https://support.apple.com/102445) after verifying the source. Minimum deployment targets are not a claim of testing on those OS versions.

The app name changes from `KuroCat-GGBond` to `KuroCat-Friends`. The new app uses its own `kurocat-friends` settings directory and needs its own OS permissions. Local Friends 1.1.0 settings are retained when upgrading to 1.1.1. [v1.0.0](https://github.com/newsun-boki/GGBond_Pet/releases/tag/v1.0.0) remains available for rollback. See [installation notes](docs/INSTALL.md).

## Performance and validation

The initial local Friends build performed about 1,616 clipped image draws per frame. v1.1.1 submits cached textured meshes through WebGL and composites the character into the existing 2D canvas twice per frame. Keyboard geometry, labels, hand trajectories, tracking, and combos remain intact. Canvas 2D is available as a fallback if WebGL is unavailable or its context is lost.

In a native Retina WKWebView replay at 420 × 440 logical pixels, Hello Kitty and Naiwa improved from approximately 3 fps to 60 fps; GG Bond reached approximately 58 fps. Results depend on hardware, window size and system load. [Method and raw measurements](docs/PERFORMANCE.md).

Motion tests, key/mouse replay, privacy/toggle recovery, GPU loss/restoration and native WebKit checks pass. The inherited global-input/fullscreen implementation remains; this release has not re-tested every host app, input method or fullscreen configuration. Single-view artwork can stretch at extreme arm poses.

## Development

Requires Node.js 22+, Rust 1.100.0 and [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```sh
npm ci
npm run test:motion
npm run build
npm run tauri:dev
```

`npm run build:preview` creates a self-contained HTML. Packaging and skin registration are documented in [development notes](docs/DEVELOPMENT.md). These are built-in application renderers, not JSON skins that can be imported into unmodified KuroCat or Live2D models.

## Privacy and licensing

This fork adds no input-text logging or telemetry. Key bubbles can display key names and can be disabled. Inherited password detection does not cover every app. MCP defaults to disabled and should remain loopback-only. Automatic installation of upstream updates is disabled; update manually from this repository.

Software code is MIT-licensed with KuroCat attribution retained. BigFish asset terms remain with the files. **The code license grants no GG Bond, Hello Kitty or Naiwa character/trademark rights.** The new artwork is AI-assisted unofficial fan art, not an official model or endorsement. Hello Kitty rights belong to Sanrio and the respective rightsholders; other characters belong to their respective rightsholders. See [NOTICE.md](NOTICE.md) and [ASSET_LICENSE.md](ASSET_LICENSE.md).
