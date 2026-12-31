# WATA6 本地航班与城市数据

本作提供游戏模拟。航班号、时刻、客座率、报酬、游戏机场位置和运行规则均为游戏设定，不能用于真实导航或飞行。

## 实装的开源组件

渲染使用 Three.js，物理使用 Rapier，后期及粒子可查 src/world/effects.js 中的 postprocessing、three.quarks。Playwright 用于浏览器回归。不同渲染后端按能力选择特效路径。

本次为航站楼接入 [Tone.js](https://github.com/Tonejs/Tone.js) 的包络及振荡器，值机和登机时通过游戏音效总线播放提示音。航路计算接入 [GeographicLib](https://github.com/geographiclib/geographiclib-js) 的 WGS84 正反解。长航段沿测地线采样。起降、转弯与进近参考游戏跑道。机组模式按预先计算的航路推进，手动飞行使用实时飞控和地面接触计算。

## 数据来源与范围

- [FAA Aircraft Characteristics Database](https://www.faa.gov/airports/engineering/aircraft_char_database) 提供 88 个机型条目的几何尺寸、质量及参考数据。另有 8 个游戏配置，包括 C919 和 C909。客机按尺寸、发动机、机翼和机身类型生成。96 个机型按家族和航电代际使用 45 组民航驾驶舱布局。载客量、推力、航程、配平和观察到的起降性能是游戏参数。96 个条目包括改型和较老型号，未核实逐架现役状态。
- [OurAirports](https://ourairports.com/data/) 公开机场数据用于 14 个机场的代码、参考经纬度与场高。其他 8 个机场为虚构地点。机场详情标注的是参考资料。实际飞行和跑道仍在游戏地图坐标中运行。时刻表模拟一天内的班次，登机后即开始任务。航站楼内部共用布局，玻璃后停机坪为绘制远景。
- 城市数据来自 [OpenFreeMap](https://openfreemap.org/) 提供的 [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright) 数据。矢量数据库按 ODbL 1.0 提供，采用 OpenMapTiles 方案。见[数据署名与下载](../../plateau-data/cities/credits.html)和[地标定位](../../plateau-data/cities/landmarks.txt)。
- 14 座现实城市覆盖中心和部分周边，采用 120,743 条道路折线与 186,626 个建筑轮廓。地图、街面驾驶、楼体碰撞、车流与空中观看共享本地米制坐标。楼高缺测时按体量估算，机场附近保留游戏布局。逐城范围、数据缺口和入口见[城市路网与选区](WATA6-城市实景路网.md)。

## 更新离线数据

从项目目录运行下列命令。城市提取脚本所需 Python 依赖与数据快照说明在 tools/city-survey.py 文件开头。

```sh
python3 tools/airline-data.py
python3 tools/city-survey.py plateau-data/cities
python3 tools/city-orthomap.py plateau-data/cities
npm run build
```

组件许可见[第三方说明](../../THIRD_PARTY_NOTICES.md)。

## 灾害目录与效果参考

- [UNDRR / ISC 2025 年灾害信息档案](https://www.undrr.org/publication/documents-and-publications/hazard-information-profiles-hips-2025-version)给出八类、281 项的目录范围。与 [IFRC GO 的编号对应表](https://github.com/IFRCGo/pystac-monty/blob/main/pystac_monty/HazardProfiles.csv)核对编号。游戏内使用自编中文短名和交互规则，未分发对应表原文件或档案正文。
- [NOAA 关于热带气旋命名的解释](https://oceanservice.noaa.gov/facts/cyclone.html)用于台风与飓风共用动力模型的设计。水龙卷和尘卷风为另列的局部涡旋玩法，沿用涡旋模型的游戏索引。
- [美国国家气象局的海啸说明](https://www.weather.gov/safety/tsunami-about)用于多次来波设计。[美国地质调查局的地震效应说明](https://www.usgs.gov/programs/earthquake-hazards/what-are-effects-earthquakes)用于地表断裂、滑坡和海啸的次生事件设置。港口附近的判断半径、波高、秒数及游戏强度均由游戏设定。
- [民航驾驶舱资料和模拟边界](WATA6-民航驾驶舱.md)单列说明机型外观、布局和目前能操作的控件。
