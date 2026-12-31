# WATA6 · 第三方许可与数据来源

WATA6 的非商业许可仅适用于作者有权许可的内容。以下代码、数据和贴图各自保留原有许可和使用条件，包括其允许的商业用途。项目名、机型名称和机构名称用于识别，均不表示相关组织为本作背书。

## JavaScript 依赖

版本以 [package-lock.json](package-lock.json) 为准。[第三方许可原文](THIRD_PARTY_LICENSES.txt) 收录了直接依赖、传递依赖和开发工具的许可证及随包声明。网页构建会把运行时依赖的许可写入对应的脚本包，请在重新打包时保留。

| 用途 | 软件包 | 许可证 |
| --- | --- | --- |
| 三维绘制 | three | MIT |
| 刚体与碰撞 | @dimforge/rapier3d-compat · cannon-es | Apache-2.0 · MIT |
| 后期处理 | postprocessing | Zlib |
| 粒子 | three.quarks · quarks.core | MIT |
| 地理计算 | geographiclib-geodesic | MIT |
| 音频与运行库 | tone · standardized-audio-context · automation-events · @babel/runtime | MIT |
| 辅助函数 | tslib | 0BSD |
| 打包与浏览器测试 | esbuild · playwright-core | MIT · Apache-2.0 |

## 城市、道路与高程

- **© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)**。城市道路和建筑轮廓由 [OpenFreeMap](https://openfreemap.org/) 提供，采用 © [OpenMapTiles](https://openmaptiles.org/) 方案。衍生城市矢量数据库（含 [citySurvey.js](src/world/citySurvey.js) 中的相关坐标）按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 共享。[数据下载与署名](plateau-data/cities/credits.html) 列出了各城市 JSON 和底图。[地标坐标来源](plateau-data/cities/landmarks.txt) 记录了对应的位置依据。游戏中城际公路的路线及驾驶规则经过设计。
- **Mapzen Terrain Tiles**。地形瓦片采用 [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 上的高程数据，含 USGS 的 SRTM、GMTED2010 和 NOAA 的 ETOPO1。局部低值经过修补，马纳斯鲁峰使用 [Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/) 补齐。原始署名、版权声明、分辨率和修改细节见 [plateau-data/credits.txt](plateau-data/credits.txt)。[低分辨率预览](src/world/overviewData.js)和游戏用高程采样同样来自这些数据。
- **Made with Natural Earth**。大陆底图使用 [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) 公有领域的海岸、河流和湖泊数据。

分发地图时请一并保留 `plateau-data/credits.txt`、`plateau-data/cities/credits.html`、城市数据及地图内署名。虚拟地形、航线和道路只用于游戏，不能用于导航。

## 天空、路面和天体

| 资源 | 来源和处理 |
| --- | --- |
| 天空与地表 | [Poly Haven · CC0](https://polyhaven.com/license) 提供[晴空](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)、[阴云](https://polyhaven.com/a/kloofendal_overcast_puresky)、[晚霞](https://polyhaven.com/a/belfast_sunset_puresky)、[沥青](https://polyhaven.com/a/asphalt_02)和[岩壁](https://polyhaven.com/a/rock_face_03)。游戏使用处理过的贴图。 |
| 地球 | NASA EOSDIS GIBS、Earth Observatory 的 Blue Marble、Black Marble 与云层合成数据。详见[地球影像署名](textures/EARTH-CREDITS.md)和 [NASA 媒体使用指引](https://www.nasa.gov/nasa-brand-center/images-and-media/)。 |
| 水星、金星大气、火星、木星、土星、天王星、海王星、银河星空 | [Solar System Scope](https://www.solarsystemscope.com/textures/) 根据 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提供。桌面版使用 2K 贴图，移动版另有缩小并重新编码的副本，运行时叠加光照和调色。 |
| 月球与冥王星 | 月面颜色和高程来自 [NASA CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/)，已转换和重采样。冥王星来自 [New Horizons](https://science.nasa.gov/photojournal/pluto-color-map/)。提供者和修改记录见[天体影像署名](textures/SOLAR-CREDITS.md)。 |

`textures/mobile/` 中的云层、夜景、天空、月球和冥王星等贴图也是原素材的缩小或重编码版本。

## 航空与灾害参考

飞机尺寸参考 [FAA Aircraft Characteristics Database](https://www.faa.gov/airports/engineering/aircraft_char_database)。机场代码、场高和位置使用 [OurAirports 公有领域数据](https://ourairports.com/data/)。灾害分类参考 [UNDRR / ISC Hazard Information Profiles](https://www.undrr.org/publication/documents-and-publications/hazard-information-profiles-hips-2025-version)。航班时刻、客流和灾害表现均为游戏设计。


## 游戏音频与插画

配乐为本项目使用 Sound 生成的曲目，运行目录为 `sound/bgm/`。本项目同时包含为游戏制作的启动插画、界面图形与游戏截图。非商业授权限于本项目有权提供的部分。相关角色、标识与其他第三方元素的权利属于各自权利人。
原型模型与衍生网格由项目方提供并确认可随本仓库公开分发。可在 [原始 STL](models/烟小科.stl) 查看手办，并用 [提取脚本](extractSculpt.mjs) 复现动画网格。
