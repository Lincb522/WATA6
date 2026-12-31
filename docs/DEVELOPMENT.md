# 开发指南

[首页](../README.md) · [English](DEVELOPMENT.en.md)

## 第一次启动

需要 Git、Node.js 22.2 或以上以及 npm。建议使用 Node.js 24，并在浏览器设置中启用硬件加速。在仓库根目录运行下面两条命令。

```sh
npm ci
npm run dev
```

打开 [本地游戏](http://127.0.0.1:48694/)。本地服务只监听回环地址，支持媒体的 Range 请求。要更换端口，在 macOS 或 Linux 执行 `PORT=5173 npm start`，在 PowerShell 先执行 `$env:PORT = "5173"` 再执行 `npm start`。

`dev` 依次构建并启动服务。改动源码后，在另一个终端运行 `npm run build`，然后刷新页面。当前流程没有热更新。日常运行不需要 Python、FFmpeg 或任何密钥。

## 从入口读源码

| 目录或文件 | 主要内容 |
| --- | --- |
| [src/page.html](../src/page.html) 和 [src/launcher.js](../src/launcher.js) | 页面框架、封面轮播、启动与更新日志 |
| [src/main.js](../src/main.js) | 输入、摄像机、渲染后端选择、分辨率与帧循环 |
| [src/world/](../src/world/) | 城市数据、高程、街道、角色、航班、灾害与主要玩法 |
| [src/routes.js](../src/routes.js) | 基础载具与独立驾驶场景，扩展民航和军备另有目录 |
| [src/frog.js](../src/frog.js) 和 [src/rig.js](../src/rig.js) | 角色、服装、蒙皮和关节控制 |
| [models/](../models/) 和 [textures/](../textures/) | 原始 STL、手办数据、桌面和移动贴图 |
| [artwork/](../artwork/) 和 [previews/upgrade/](../previews/upgrade/) | 启动页插画与游戏菜单预览图 |
| [sound/](../sound/) | 运行配乐、电影原声和混音素材 |
| [plateau-data/](../plateau-data/) | 高程清单、地形瓦片、湖泊、城市路网和建筑数据 |
| [tools/](../tools/) 和 [test/](../test/) | 数据预处理、逻辑测试与浏览器测试 |

[build.mjs](../build.mjs) 读取根目录 [CHANGELOG.md](../CHANGELOG.md)，将二级标题转为日志标签。封面、纹理和音频由构建器建立索引。运行时依赖先打包为模块，再按文件内容生成名称。WebGPU 模块按需载入。若设置 `WATA6_WEB_DIR`，构建和预览命令需使用相同的值。

## 怎样验证改动

```sh
npm run check
node tools/plateau-dem.mjs --verify
```

第一条命令校验模型、构建、模块引用、压缩文件、配乐清单，并执行 Node.js 测试。第二条在本地核对地形数据。只改一个模块时，可以先运行对应测试，例如 `node test/swimStroke.mjs`。

浏览器测试需要本机已安装 Google Chrome。需要测试 WebKit 时，按锁文件版本安装对应的浏览器。先运行 `npm start`，再打开第二个终端。

```sh
npx playwright-core install webkit
node test/launcherPlay.mjs
npm run test:mobile
```

只检查 Chrome 可以运行 `ENGINE=chrome npm run test:mobile`。自定义地址可用 `npm run test:mobile -- http://127.0.0.1:5173/`。脚本检查真实画布和投影比例、旋转、触点与视角切换。浏览器模拟无法验证手机上的内存上限、安全区、音频路由或应用内置浏览器。

## 资源制作

- **模型**　[烟小科.stl](../models/烟小科.stl) 是原始模型。`npm run model` 重新生成用于动画的 `src/frogSculptData.js` 和收藏手办用的 `textures/wata-figure.bin`。`node extractSculpt.mjs --check` 只比对。提取器校验原始文件摘要，换模型时需要调整切片、朝向、绑定和服装参数。
- **海图**　`npm run bake` 先生成本地贴图模块，再用 Chrome 构建海岸采样数据，写回 `textures/bay.bin` 和 `textures/horizon.json`。
- **音画**　运行 `npm run mix` 或 `npm run render` 需要 Chrome 和 FFmpeg。前者覆盖电影混音，后者导出影片。`PREVIEW=1 npm run render` 渲染四秒预览。配乐使用已编码的 M4A，`prepare-bgm.mjs` 是可选的母带处理工具，另需自行提供有权使用的 WAV 文件。
- **地图**　离线数据已随仓库提供。只在需要更新时才运行 [数据生成工具](guides/OPEN-DATA.md)，它们可能访问外部服务或覆盖本地快照。提交前核对上游许可及修改记录。

## 静态部署

上传 `web/` 下的全部文件到独立 HTTPS 站点根目录。路径以 `/assets/` 开头，默认配置适合根域或独立子域。如果部署在子目录，需要先改构建和资源路径。

| 路径 | 建议 |
| --- | --- |
| `/`、`/index.html` | 使用 `Cache-Control: no-cache`，让浏览器检查版本 |
| `/assets/` | 文件名含哈希，可长期缓存。保留前一版本资源，允许已打开的页面继续请求 |
| `/plateau-data/` | 保留目录结构与文件名，允许重新验证缓存，缺失资源返回 404 |
| `*.gz` | 仅在客户端接受 gzip 时作为原文件的预压缩响应，并发送对应编码头 |

`npm run build:offline` 将核心资源打入 `WATA6.html`。城市与地形目录仍需单独托管，本地未收录的瓦片可能由 AWS Terrain Tiles 提供。完整地图建议使用 HTTP 服务。

## 常见问题

- **只有空白画面**　先确认浏览器可用 WebGL 2、启用了硬件加速，再看控制台里第一个失败的模块请求。用 `npm run test:build` 核对文件是否齐全。
- **城市或高原缺图**　直接打开 [本地地形清单](http://127.0.0.1:48694/plateau-data/manifest.json)。应返回 JSON。若返回 HTML，检查站点是否把所有请求重写到了主页。
- **手机没声音**　请轻触画面或喇叭按钮。若所在浏览器限制 Web Audio，可试用[兼容音频入口](http://127.0.0.1:48694/?audio=media)。
- **显存或内存紧张**　先选自动画质，再按设备调节分辨率和特效。清除站点数据会同时清除本地游戏进度。
