// Codes cross-checked against the 2025 UNDRR-ISC index. Short Chinese
// in-game labels and game responses are original. See OPEN-DATA.md.
export const families={MH:'气象水文',GH:'地质',EN:'环境',ET:'天文',TL:'技术事故',CH:'化学',BI:'生物',SO:'社会'}
export const hazards=[]
function group(prefix,labels,effects,first=1){
 const fx=effects.split(' ')
 labels.split(' ').forEach((name,i)=>{
   const code=prefix+String(first+i).padStart(2,'0')
   const effect=fx.length===1?fx[0]:fx[i]
   if(!effect)throw Error(code)
   hazards.push({code,name,family:prefix.slice(0,2),effect})
 })
}
group('MH01','下击暴流 闪电 雷暴','downburst lightning lightning')
group('MH02','沙尘暴 浓雾 霾 浮尘 烟雾','sandstorm fog smog sandstorm smoke')
group('MH03','强风 直线风暴 大风 飑线 龙卷风 低压气旋 温带气旋 副热带气旋 热带气旋','wind squall wind squall tornado squall squall cyclone cyclone')
group('MH04','干旱 暴雨 暴风雪 冰雹 强降雪 雪暴','drought cloudburst blizzard hail snow blizzard')
group('MH05','热浪 寒潮 牲畜雪灾 冰冻 霜冻 冻雨 雨凇 地霜 积冰 融冻','heat cold blizzard cold frost icestorm icestorm frost frost thaw')
group('MH06','洪水 沿海洪水 河口洪水 山洪 河流漫溢 地下水涌淹 地表积水 冰湖溃决 冰塞洪水 排水内涝 融雪洪水','flood surge flood flashflood flood flood flood flashflood flashflood flood flood',0)
group('MH07','异常巨浪 港湾振荡 风暴潮 风暴增水与天文潮 海啸 海冰 浮冰 海洋热浪','rogue rogue surge surge tsunami seaice seaice marineheat')
group('MH08','雪崩','avalanche')
group('ET01','地磁暴 电离层扰动 太阳耀斑 太阳高能粒子事件','geomagnetic radio solar solar')
group('ET02','天体空爆 强紫外线 陨石坠落 航天事故 近地天体 太空碎片','airburst uv meteor debris asteroid debris')
group('GH01','地震','earthquake')
group('GH02','火山喷发与熔岩流 火山灰降落 火山碎屑流 火山泥流 火山气体','volcano ashfall pyroclastic mudslide gas')
group('GH03','山体滑坡 落石 地表侧向扩展 泥石流 岩土滑动 岩体倾倒 海底滑坡 地震液化 地陷 地面沉降与隆起 土体胀缩沉降 地表断裂','landslide rockfall rupture mudslide landslide rockfall subsea liquefaction sinkhole subsidence subsidence rupture',0)
group('GH04','地基压缩 土壤退化 水土流失 河岸侵蚀与淤积 海岸侵蚀与淤积 沙丘侵移 地下气体逸出','subsidence erosion erosion erosion erosion sandstorm gas')
group('EN01','室内空气污染 点源空气污染 城市空气污染 黑碳污染 酸雨 径流污染','smoke smoke smog smoke acid spill')
group('EN02','森林砍伐 林木衰退 森林干扰 林区入侵物种 森林火灾 荒漠化 红树林退化','ecology ecology ecology pests wildfire drought ecology')
group('EN03','土地退化 海水倒灌 盐碱化 湿地退化 永冻土消融','erosion surge ecology ecology thaw')
group('EN04','海洋酸化 海平面上升 水体富营养化 珊瑚白化 采砂破坏','marineheat surge algae marineheat erosion')
group('EN05','生物多样性丧失','ecology')
group('CH01','重金属污染 砷污染 镉污染 铅污染 汞污染 氟与碘失衡','cleanup',0)
group('CH02','黄曲霉毒素污染 石棉污染 烃类污染','recall cleanup spill')
group('CH03','有毒气体 氨气事故 一氧化碳事故 氯气事故','gas',0)
group('CH04','窒息性气体','gas',0)
group('CH05','持久性有机污染 农药污染 二噁英类污染 含氟化合物污染 微塑料污染','cleanup',0)
group('CH06','食物饲料污染 劣质药品 甲醇事故 成瘾物质风险 海洋毒素','recall recall recall medical recall')
group('CH09','腐蚀性物质事故 硝酸铵事故 化学剂危害','cleanup industrial exclusion')
group('BI01','空气传播疾病 血源性病毒 腹泻病 食源性疾病 热带病 性传播疾病 疫苗可预防疾病 媒介传播疾病 病毒性出血热 水源性疾病 隐孢子虫病 囊虫病 人畜共患病','medical')
group('BI02','炭疽 布鲁氏菌病 基孔肯雅热 霍乱 新冠疫情 克里米亚刚果出血热 登革热 白喉 埃博拉 大肠杆菌病 甲肝 乙肝 丙肝 艾滋病 拉沙热 麻风 钩端螺旋体病 李斯特菌病 疟疾 马尔堡病毒病 麻疹 流行性脑膜炎 中东呼吸综合征 猴痘 副伤寒 伤寒 百日咳 鼠疫 脊髓灰质炎 朊病毒病 Q热 狂犬病 轮状病毒病 细菌性痢疾 天花 严重急性呼吸综合征 结核病 锥虫病 水痘与带状疱疹 西尼罗热 黄热病 寨卡 季节性流感 流感大流行 禽流感','medical')
group('BI03','动物疫病 非洲猪瘟 猪瘟 牛传染性胸膜肺炎 山羊传染性胸膜肺炎 口蹄疫 牛结节性皮肤病 新城疫 螺旋蝇病 小反刍兽疫 裂谷热 牛瘟 牡蛎养殖疫害 对虾养殖疫害','livestock')
group('BI04','虫灾 蝗灾 入侵植物','pests locust ecology')
group('BI05','植物细菌病 植物真菌病 植物病毒及类病毒病','crops')
group('BI06','抗微生物药物耐药性 生物危害 有害藻华 人兽冲突 蛇咬伤','medical exclusion algae wildlife medical')
group('TL01','恶意软件事故 数据泄漏 持续性网络入侵 网络服务中断 供应链入侵 网络欺凌 社会工程诈骗','outage records outage radio supply records records')
group('TL02','建筑倒塌 高层建筑外墙事故 结构失效 桥梁损毁 水坝溃决 供应链中断 基础设施瘫痪 核电站事故 城市停电 供水中断 应急通信中断 无线电故障 隧道事故 排水管网溢流 水库洪水','collapse fire collapse bridge flashflood supply blackout exclusion blackout drinking radio radio closure flood flood')
group('TL03','油品泄漏 工业污染 土壤污染 爆炸 火灾 爆炸物事故 矿难 油气开采事故 自然灾害诱发工业事故','spill smog cleanup industrial fire industrial collapse industrial industrial')
group('TL04','航空事故 内河事故 海事事故 铁路事故 道路交通事故','aircrash shipwreck shipwreck rail crash')
group('TL05','灾后废弃物 固体垃圾 污水污染 危废污染 塑料污染 海洋垃圾 电子废物 医疗废物 填埋场事故 污水塘事故 尾矿事故','rubble cleanup spill cleanup cleanup flotsam cleanup cleanup cleanup spill mudslide')
group('TL06','放射性废物 放射性物质事故 核事故','exclusion')
group('SO01','跨国冲突 地区冲突 社会动荡','aid')
group('SO02','遗留爆炸物 冲突环境损害','exclusion cleanup')
group('SO03','暴力事件 人群拥挤踩踏 群体心理危机','aid crowd medical')
group('SO04','金融冲击','supply')
const presets={tornado:'MH0305',cyclone:'MH0309',earthquake:'GH0101',tsunami:'MH0705',fire:'TL0305',wildfire:'EN0205',
 storm:'MH0103',lightning:'MH0102',heat:'MH0501',cold:'MH0502',icestorm:'MH0506',fog:'MH0202',squall:'MH0304',
 landslide:'GH0300',flood:'MH0600',flashflood:'MH0603',industrial:'TL0304',surge:'MH0703',meteor:'ET0203',
 blackout:'TL0209',sandstorm:'MH0201',blizzard:'MH0403',smog:'EN0103',spill:'TL0301',radio:'TL0212'}
for(const h of hazards)h.key=Object.keys(presets).find(key=>presets[key]===h.code)||h.code
for(const h of hazards)if(h.key===h.code&&!hazards.some(q=>q.key===h.effect))h.key=h.effect
export const indexSize=hazards.length
for(const [key,name,code] of [['typhoon','台风','MH0309'],['hurricane','飓风','MH0309'],['waterspout','水龙卷','MH0305'],['dustdevil','尘卷风','MH0305']]){
 hazards.push({code,name,key,family:'MH',effect:key,variant:true})
}
export const lookup=id=>hazards.find(h=>h.key===id)||hazards.find(h=>h.code===id)
export const featured='typhoon hurricane tornado tsunami earthquake fire flood flashflood avalanche wildfire landslide sandstorm blizzard hail cloudburst volcano meteor blackout geomagnetic locust industrial crash'.split(' ').map(lookup)
export const cascades={
 typhoon:'surge',hurricane:'surge',cyclone:'surge',storm:'flashflood',lightning:'wildfire',earthquake:'tsunami',
 volcano:'ashfall',cloudburst:'flashflood',flashflood:'mudslide',thaw:'flood',drought:'wildfire',wildfire:'smoke',
 landslide:'rockfall',industrial:'fire',fire:'smoke',blackout:'radio',subsea:'tsunami',icestorm:'blackout',avalanche:'closure'
}
