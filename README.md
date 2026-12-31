<p align="center">
  <a href="https://wata6.zijiu522.cn/"><img src="docs/images/wata6.svg" width="100%" alt="WATA6"></a>
</p>

<h2 align="center">侠蛙列车手 · 罪恶蛙市</h2>
<p align="center">骑摩托去海边，换一架客机飞越上海，赶在日落前把神舟带回家。</p>
<p align="center">
  <strong><a href="https://wata6.zijiu522.cn/">▶ 在线试玩</a></strong>　·　
  <a href="https://wata6.zijiu522.cn/?hub=1">玩法中心</a>　·　
  <a href="#本地运行">本地运行</a>　·　
  <a href="CHANGELOG.md">更新日志</a>　·　
  <a href="README.en.md">English</a>
</p>

<p align="center">
  <a href="https://threejs.org/"><img src="docs/badges/three.svg" alt="Three.js r180"></a>
  <a href="src/main.js"><img src="docs/badges/api.svg" alt="WebGPU · WebGL 2"></a>
  <a href="src/world/"><img src="docs/badges/physics.svg" alt="Rapier · Cannon-es"></a>
  <a href="build.mjs"><img src="docs/badges/tools.svg" alt="esbuild 0.28"></a>
  <a href="package.json"><img src="docs/badges/node.svg" alt="Node.js 22.2+"></a>
  <a href="LICENSE"><img src="docs/badges/license.svg" alt="PolyForm Noncommercial"></a>
</p>

[![海滨公路，日落时分的摩托骑行，已隐藏界面](docs/images/coast.jpg)](https://wata6.zijiu522.cn/)

**WATA6** 是 ZIJIU522 开发的浏览器 3D 开放世界游戏。开局从白帆港出发，两位奶蛙主角都能换装、步行、驾驶和潜泳。你可以拐进街角小店，接一单送客任务，也可以打开地图，把终点设在数千公里外的拉萨。

游戏本体在浏览器内运行，存档保存在当前站点。桌面优先尝试 WebGPU，移动端使用 WebGL 2。这里公开的是 **1.0.0** 的源码、角色原模、运行素材、数据处理工具和测试。采用[非商业许可](#使用许可)。

## 从哪儿开始

点下方的场景名可以直接试玩。想保留日常进度，建议从[主入口](https://wata6.zijiu522.cn/)进入。部分场景链接会开启独立体验。

| [白帆港 · 街头生活](https://wata6.zijiu522.cn/?visit=harbor&sky=sunset) | [潜入港湾 · 水下探索](https://wata6.zijiu522.cn/?visit=swim&entry=water&sky=clear) |
| :--- | :--- |
| [![角色下车比耶，身边是街上的居民和摩托车](docs/images/portrait.jpg)](docs/images/portrait.jpg) | [![奶蛙潜入清澈海水中，前方有鱼群，界面显示深度、氧气和体力](docs/images/swim.jpg)](docs/images/swim.jpg) |
| 下车换装、逛商铺、用手机叫车。路人会赶路、避让，也会对碰撞和灾害作出反应。 | 在码头下水，潜到船底，松开按键保持深度。记得留意氧气和体力，再游回船边。 |
| **[上海 · 飞越黄浦江](https://wata6.zijiu522.cn/?visit=shanghai&mode=air&mark=1&sky=sunset)** | **[珠峰 · 北坡营地](https://wata6.zijiu522.cn/?visit=camp)** |
| [![从战机后方俯瞰黄浦江和陆家嘴](docs/images/shanghai.jpg)](docs/images/shanghai.jpg) | [![越野车停在珠峰北坡的帐篷和雪峰之间](docs/images/everest.jpg)](docs/images/everest.jpg) |
| 14 座现实城市的部分城区采用实际道路与建筑轮廓数据。切回地面，沿城际路网经武汉、重庆、成都驶向高原。 | 在海拔约 5,426 米的营地停好越野车，步行去帐篷区。也可以从[机场飞往珠峰](https://wata6.zijiu522.cn/?visit=corridor&to=everest&sky=clear)。 |
| **[A320 · 坐进驾驶舱](https://wata6.zijiu522.cn/?visit=flightdeck&aircraft=A320&sky=clear)** | **[C919 · 上海浦东最后进近](https://wata6.zijiu522.cn/?visit=landing&to=shanghai&aircraft=C919&sky=sunset)** |
| [![A320 第一人称驾驶舱、主飞行显示器与侧杆](docs/images/cockpit.jpg)](docs/images/cockpit.jpg) | [![日落中飞向浦东跑道的 C919](docs/images/arrival.jpg)](docs/images/arrival.jpg) |
| 选择机长或乘客身份。民航目录包含 96 个机型及改型，按系列和航电划分为 45 组座舱布局。 | 从最后一段航程开始，观察主轮接地、扰流板展开、减速滑行，跟着地勤进位，再看乘客下机。 |
| **[滨海大道 · 载具与视角](https://wata6.zijiu522.cn/?visit=harbor&sky=sunset)** | **[神舟 · 末段回收](https://wata6.zijiu522.cn/?recovery=rocket)** |
| [![白帆港摩托车跟随视角，显示小地图、速度表和驾驶操作](docs/images/harbor.jpg)](docs/images/harbor.jpg) | [![神舟返回舱着陆后，航天员出舱与地面搜救队会合](docs/images/recovery.jpg)](docs/images/recovery.jpg) |
| 在载具库挑一辆车、一艘船或一架飞机，试试它的驾驶位。切换载具时，游戏也会切换配乐。 | 练习离轨、再入与落地。九种航天器有各自的回收过场，从神舟开伞到星舰翻身制动。 |

> 截图来自 1.0 游戏实机渲染。点图片看原图，点标题进入场景。航班时刻和操控参数为游戏设定，城区范围见[选区与精度说明](docs/guides/WATA6-城市实景路网.md)。

### 还有哪些玩法

- **[灾害与救援](docs/guides/WATA6-灾害与应急.md)**　先到[南岬火山](https://wata6.zijiu522.cn/?visit=caldera&sky=clear)看看平静的火山口，再去[灾害中心](https://wata6.zijiu522.cn/?hub=disasters)调整强度。观察熔岩流向、街区疏散、车辆随水流移动和建筑受损。
- **[训练场](docs/guides/WATA6-个人训练场.md)**　从[个人武器库](docs/guides/WATA6-个人武器库.md)选择装备，参加定靶、移动靶或限时追光挑战。训练场使用独立的装备、弹药和计分。
- **[机场、军备与航母](docs/guides/WATA6-机场与军备.md)**　在跑道和甲板之间练习起降。歼-35 可以弹射起飞、拦阻着舰，F-35B 支持垂直起降。
- **[光影与电影模式](docs/guides/WATA6-全局光影与材质.md)**　试试同一段海岸线在晴空、暴雨和晚霞下的区别。在海岸骑行时按 `H` 隐藏界面，或从顶部进入电影模式。

### 常用操作

| 想做什么 | 默认键位 |
| --- | --- |
| 打开玩法中心、世界地图 | `F1`、`4` |
| 步行或驾驶、上下车或登船 | `W A S D`、`Q` |
| 切换视角、骑行时切换界面显示 | `1`、`H` |
| 水下冲刺、下潜、上浮、回到水面 | `Shift`、`O`、`I`、`空格` |
| 打开灾害中心、进入训练场 | `F2`、`F6` |

步行时，靠近慢行车辆的前门按 `H` 可以抢车，附近的警察和目击者可能作出反应。

手机横屏游玩时，使用画面两侧的摇杆和动作键。不同载具和任务会更换控件，具体以屏幕提示为准。若浏览器拦截自动播放，轻触喇叭开启声音。更多路线见[大世界试玩指南](docs/guides/WATA6-大世界试玩.md)和[民航驾驶舱手册](docs/guides/WATA6-民航驾驶舱.md)。

## 本地运行

安装 Git、Node.js 22.2 或更高版本和 npm。建议使用 Node.js 24。地图与配乐已随仓库提供，首次下载约 **510 MiB**，无需 Git LFS、数据库或 API 密钥。

```sh
git clone --depth 1 https://github.com/Lincb522/WATA6.git
cd WATA6
npm ci
npm run dev
```

打开 [http://127.0.0.1:48694/](http://127.0.0.1:48694/)。`dev` 会先构建，再启动本地静态服务器。修改源码后，在另一终端运行 `npm run build` 并刷新页面。

| 命令 | 用途 |
| --- | --- |
| `npm start` | 预览现有 `web/`，可用环境变量 `PORT` 换端口 |
| `npm run build` | 生成可部署的静态站点，将资源按内容哈希命名 |
| `npm run check` | 校验原模与动画网格、构建产物、资源引用和逻辑测试 |
| `npm run test:mobile` | 对已启动的游戏进行 WebKit 和 Chrome 触控及横屏检查，需安装浏览器 |
| `npm run model` | 从 [烟小科.stl](models/烟小科.stl) 重建角色网格和手办资源 |
| `npm run build:offline` | 生成 `WATA6.html`，大地图仍需独立地形数据 |

**部署**时将整个 `web/` 作为站点根目录，经 HTTPS 提供 `/assets/` 和 `/plateau-data/`。部分本地覆盖范围以外的地形会按需请求远程瓦片。测试环境、缓存规则及故障排查见[开发指南](docs/DEVELOPMENT.md)。

## 技术与源码

| 模块 | 实现 | 从这里读起 |
| --- | --- | --- |
| 渲染 | Three.js、WebGPU、WebGL 2、postprocessing、three.quarks | [启动与后端选择](src/main.js) · [WebGPU](src/gpuStage.js) · [WebGL 2](src/stage.js) · [粒子](src/world/effects.js) |
| 动作与物理 | 蒙皮骨骼、逆向运动学、Rapier、cannon-es | [角色](src/frog.js) · [骨骼](src/rig.js) · [游泳](src/swimStroke.js) · [人车碰撞](src/world/vehicleImpact.js) |
| 城市与飞行 | 高程瓦片、道路与建筑数据、GeographicLib 测地线 | [高程](src/world/dem.js) · [城市](src/world/continent.js) · [航路](src/world/airlinePlan.js) |
| 载具与航天 | 载具状态、轨道计算、回收镜头调度 | [载具目录](src/routes.js) · [轨道飞行](src/orbitalFlight.js) · [回收脚本](src/recoveryScript.js) |
| 音频 | Web Audio、Tone.js、按场景加载的 69 条配乐 | [曲目表](src/scorebook.js) · [混音](src/surround.js) |
| 构建与测试 | esbuild、Node.js、Playwright | [打包](build.mjs) · [测试](test/) · [维护工具](tools/) |

## 使用许可

**源码公开，禁止未经许可的商业使用。** WATA6 原创软件采用 [PolyForm Noncommercial 1.0.0](LICENSE)。可在许可范围内学习、修改和非商业分发。分发时须保留 [NOTICE](NOTICE) 中的必要声明，并附许可文本或其网址。商用需另行获得授权。

由于限制商业用途，本项目属于源码可用项目（source-available），不符合 [OSI 开源定义](https://opensource.org/osd)中的用途自由要求。

第三方库、影像和数据保留各自的许可。城市矢量数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，采用 ODbL 1.0。请阅读[第三方许可与署名](THIRD_PARTY_NOTICES.md)、[许可原文](THIRD_PARTY_LICENSES.txt)和[数据来源](docs/guides/OPEN-DATA.md)。

欢迎提出 [Issue](https://github.com/Lincb522/WATA6/issues) 或阅读[贡献指南](CONTRIBUTING.md)。
