# WATA6 1.0 · 城市实景路网

[北京街区地图](../media/cities/beijing-map.jpg)　[上海导航](../media/cities/shanghai-map.jpg)　[成都天府双塔街景](../media/cities/chengdu.jpg)

点击城市名称从地面开始驾驶。点击地标名称可到附近的道路查看地标。按 W 起步，按 Q 下车。打开「世界地图」可切换市区街道和大地图。点街道设置导航，重复点同一标记可取消。道路没有连通时，系统会显示提示。

## 街道导航和路口

在当前城市打开「世界地图」，点街道或粉色地标即可导航。地图顶部会提前显示下一次转向或未连通提示。关闭地图后，小地图下方会继续显示左转、右转、掉头或直行提示和剩余路程。要取消导航，点目的地圆点或文字。浏览其他城市时，点地标进入预览。

[青岛路口与转向提示](../media/cities/qingdao-turn.jpg)　[上海分幅道路](../media/cities/shanghai-divider.jpg)

- 车道线按米绘制，在相交路面处留白。空间充足的路口增加停止线、斑马线和直行箭头。相近的平行道路按几何关系识别分幅，减少重复中心线。
- 信号灯和车流共用路口时序，车辆会在红灯前制动、预留前车间距并避让行人。转弯时平滑衔接两条车道。行人与停放车辆的初始位置避开交叉口核心区。
- 标线、方向和灯控方案为游戏估算。路径按相连的道路端点计算，未完整包含单行、禁转或分层立交等交通限制。仅在几何上相交的道路不会自动变成可转弯的路口。导航无法连通时请改选邻近道路。

## 选区和数据量

14 城共取 120,743 条道路折线、186,626 个建筑轮廓和 21 个地标坐标。表中尺寸为每座城市中心 5 × 5 张 14 级矢量瓦片按中心纬度换算的近似宽高。道路使用更大的外围选区。地标距离市中心超过 1.45 公里时还会加取地标邻域，重合瓦片去重。建筑数字为源数据轮廓条数，部分复杂建筑含多个分体。各城数据密度不同。

| 驾驶入口 | 中心建筑选区约宽 × 高（千米） | 道路折线 | 建筑轮廓 | 地标街道入口 | 游戏截图 |
| --- | --- | ---: | ---: | --- | --- |
| [北京](https://wata6.zijiu522.cn/?visit=beijing&sky=clear) | 9.4 × 9.4 | 13,391 | 16,493 | [天坛祈年殿](https://wata6.zijiu522.cn/?visit=beijing&mode=street&mark=0&sky=clear)、[中国尊](https://wata6.zijiu522.cn/?visit=beijing&mode=street&mark=1&sky=clear) | [画面](../media/cities/beijing.jpg) |
| [上海](https://wata6.zijiu522.cn/?visit=shanghai&sky=clear) | 10.5 × 10.4 | 9,984 | 20,157 | [东方明珠](https://wata6.zijiu522.cn/?visit=shanghai&mode=street&mark=0&sky=clear)、[上海中心大厦](https://wata6.zijiu522.cn/?visit=shanghai&mode=street&mark=1&sky=clear)、[上海环球金融中心](https://wata6.zijiu522.cn/?visit=shanghai&mode=street&mark=2&sky=clear)、[金茂大厦](https://wata6.zijiu522.cn/?visit=shanghai&mode=street&mark=3&sky=clear) | [画面](../media/cities/shanghai.jpg) |
| [广州](https://wata6.zijiu522.cn/?visit=guangzhou&sky=clear) | 11.3 × 11.2 | 15,945 | 12,409 | [广州塔](https://wata6.zijiu522.cn/?visit=guangzhou&mode=street&mark=0&sky=clear) | [画面](../media/cities/guangzhou.jpg) |
| [成都](https://wata6.zijiu522.cn/?visit=chengdu&sky=clear) | 10.5 × 10.5 | 8,706 | 32,190 | [天府双塔](https://wata6.zijiu522.cn/?visit=chengdu&mode=street&mark=0&sky=clear) | [画面](../media/cities/chengdu.jpg) |
| [深圳](https://wata6.zijiu522.cn/?visit=shenzhen&sky=clear) | 11.3 × 11.2 | 13,072 | 8,819 | [平安金融中心](https://wata6.zijiu522.cn/?visit=shenzhen&mode=street&mark=0&sky=clear) | [画面](../media/cities/shenzhen.jpg) |
| [拉萨](https://wata6.zijiu522.cn/?visit=lhacity&sky=clear) | 10.6 × 10.6 | 1,231 | 2,165 | [布达拉宫](https://wata6.zijiu522.cn/?visit=lhacity&mode=street&mark=0&sky=clear)、[大昭寺](https://wata6.zijiu522.cn/?visit=lhacity&mode=street&mark=1&sky=clear) | [画面](../media/cities/lhacity.jpg) |
| [重庆](https://wata6.zijiu522.cn/?visit=chongqing&sky=clear) | 10.6 × 10.6 | 10,039 | 4,030 | [重庆来福士](https://wata6.zijiu522.cn/?visit=chongqing&mode=street&mark=0&sky=clear)、[山城吊脚楼](https://wata6.zijiu522.cn/?visit=chongqing&mode=street&mark=1&sky=clear) | [画面](../media/cities/chongqing.jpg) |
| [西安](https://wata6.zijiu522.cn/?visit=xian&sky=clear) | 10.1 × 10.1 | 8,381 | 38,000 | [西安钟楼](https://wata6.zijiu522.cn/?visit=xian&mode=street&mark=0&sky=clear)、[大雁塔](https://wata6.zijiu522.cn/?visit=xian&mode=street&mark=1&sky=clear) | [画面](../media/cities/xian.jpg) |
| [武汉](https://wata6.zijiu522.cn/?visit=wuhan&sky=clear) | 10.5 × 10.5 | 7,618 | 5,486 | [黄鹤楼](https://wata6.zijiu522.cn/?visit=wuhan&mode=street&mark=0&sky=clear) | [画面](../media/cities/wuhan.jpg) |
| [乌鲁木齐](https://wata6.zijiu522.cn/?visit=urumqi&sky=clear) | 8.8 × 8.8 | 4,713 | 7,698 | [国际大巴扎](https://wata6.zijiu522.cn/?visit=urumqi&mode=street&mark=0&sky=clear) | [画面](../media/cities/urumqi.jpg) |
| [昆明](https://wata6.zijiu522.cn/?visit=kunming&sky=clear) | 11.1 × 11.0 | 7,402 | 5,921 | [金马碧鸡坊](https://wata6.zijiu522.cn/?visit=kunming&mode=street&mark=0&sky=clear) | [画面](../media/cities/kunming.jpg) |
| [杭州](https://wata6.zijiu522.cn/?visit=hangzhou&sky=clear) | 10.6 × 10.5 | 9,425 | 14,314 | [雷峰塔](https://wata6.zijiu522.cn/?visit=hangzhou&mode=street&mark=0&sky=clear) | [画面](../media/cities/hangzhou.jpg) |
| [哈尔滨](https://wata6.zijiu522.cn/?visit=harbin&sky=clear) | 8.5 × 8.5 | 5,573 | 9,208 | [圣索菲亚教堂](https://wata6.zijiu522.cn/?visit=harbin&mode=street&mark=0&sky=clear) | [画面](../media/cities/harbin.jpg) |
| [青岛](https://wata6.zijiu522.cn/?visit=qingdao&sky=clear) | 9.9 × 9.9 | 5,263 | 9,736 | [五月的风](https://wata6.zijiu522.cn/?visit=qingdao&mode=street&mark=0&sky=clear) | [画面](../media/cities/qingdao.jpg) |

## 1:1 的范围

- 实际城市使用 WGS84 地理坐标，局部平面以米表示，一游戏单位对应一米。地图、楼体、物理表面、地标、行人和车流都使用该城市的数据。高低空共用同一套楼体和道路，没有按高度回切方格街区。道路折线简化、投影和米级取整会引入偏差。
- 各城数据包本地加载，楼体随玩家移动分区生成，手机和桌面有不同的可见数量上限。离开中心选区后路网仍向外延伸。以中心向东、西、南、北约 10.5 公里内启动街区交通及楼体碰撞，远处的建筑会依据距离和高度优先级显示。外围没有建筑数据的区域仅保留地表和道路。
- 室外定位覆盖中心选区及部分周边。空白地块不会自动加入假想高楼。地图和驾驶环境均不覆盖整座城市的行政区域。外立面、绿植、交通规则、道路等级宽度、店面与车道属于游戏重建。缺失高度按体量估算，城市高程和机场附近净空做过平整。航站楼与跑道保留游戏布局，放置范围内的原始道路和建筑有裁剪。北上走廊的七座虚构城镇继续使用游戏街区。
- 数据来源为 [OpenFreeMap](https://openfreemap.org/) 提供的 [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright) 数据。数据下载、来源和许可见 [城市数据署名](../../plateau-data/cities/credits.html)。筛选与转换脚本为 tools/city-survey.py 和 tools/city-orthomap.py。

## 检查范围

test/surveyJunction.mjs 检查中心线避让、分幅路、灯色互斥、车辆制动与放行、导航方向，并抽样 14 城中心附近 3,156 个路段。test/citySurvey.mjs 检查 14 个离线包、地标位置与模型。test/surveyNetwork.mjs 核对 35 处驾驶和地标入口、附近碰撞网格、车流及相连路段。test/surveyPlay.mjs 使用本机 Chrome 检查交互，设置 PHONE=1 为横屏触控浏览器模拟，MAP=1 增加街道导航操作。截图为桌面与横屏浏览器在开发阶段的画面，其中部分拍摄于起步位置靠右微调前。没有以此验证实体手机运行情况。
