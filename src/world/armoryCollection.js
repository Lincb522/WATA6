// Coordinates are proportions on WATA6's character rig. All combat numbers
// are game balance values. Identifiers are stable across save versions.
export function addCollection(catalog){
 const cold=(style,rows)=>{
   for(const [key,name,nation,L,shape,width,bend,guard,action,weight=1] of rows){
     const long=style==='长兵',heavy=style==='斧钺'||style==='锤棒'
     const two=long||['zweihander','longsword','odachi','dane','sledge','quarterstaff','kanabo'].includes(key)
     const delay=(.254+.157*L+(heavy?.17:0)+(long?.064:0))*weight
     catalog.push({...catalog[0],key,name,nation,style,L,shape,width,bend,guard,action,delay,two,
      force:5.4+L*(heavy?11:4.4),range:1.06+L*1.08,damage:Math.round(21+L*23+(heavy?14:0)),clip:0,len:1})
   }
 }
 // key, display, tradition, length, edge family, section, curvature, hilt, motion
 cold('短兵',[
 ['tanto','短刀','日本',.54,'katana',.046,.027,'disk','slash'],
 ['dirk','高地长匕','苏格兰',.59,'clip',.048,0,'flat','thrust'],
 ['kukri','廓尔喀弯刀','尼泊尔',.65,'kukri',.078,-.118,'flat','chop'],
 ['kris','波刃克力士','印度尼西亚',.61,'wave',.064,.005,'kris','thrust'],
 ['bowie','鲍伊刀','美国',.57,'clip',.073,.012,'cross','slash'],
 ['jambiya','弯刃腰刀','也门',.49,'leaf',.078,.162,'waist','thrust'],
 ['mainGauche','左手格挡剑','西欧',.67,'spike',.045,.002,'basket','thrust'],
 ['stiletto','细剑匕首','意大利',.49,'spike',.025,0,'cross','thrust'],
 ['baselard','巴塞尔短剑','瑞士',.64,'twin',.058,0,'waist','thrust'],
 ['seax','撒克逊单刃刀','北欧',.7,'seax',.065,0,'flat','slash'],
 ['katar','横握拳剑','印度',.52,'spike',.094,0,'frame','thrust'],
 ['karambit','爪刀','东南亚',.35,'hook',.045,-.126,'ring','slash']
 ])
 cold('刀剑',[
 ['jian','汉剑','中国',1.21,'twin',.056,0,'jian','thrust'],
 ['tangdao','唐横刀','中国',1.18,'katana',.058,.008,'flat','slash'],
 ['liuyedao','柳叶刀','中国',1.09,'dao',.062,.136,'disk','slash'],
 ['dadao','大刀','中国',1.04,'chop',.102,.11,'ring','chop'],
 ['katana','打刀','日本',1.17,'katana',.052,.116,'disk','slash'],
 ['wakizashi','胁差','日本',.87,'katana',.051,.066,'disk','slash'],
 ['odachi','大太刀','日本',1.75,'katana',.062,.16,'disk','slash'],
 ['longsword','长剑','西欧',1.43,'twin',.072,0,'cross','slash'],
 ['zweihander','双手巨剑','德意志',1.78,'flame',.078,0,'great','slash'],
 ['rapier','迅捷剑','西欧',1.35,'spike',.027,0,'basket','thrust'],
 ['estoc','破甲刺剑','西欧',1.46,'spike',.037,0,'cross','thrust'],
 ['sabre','轻骑兵军刀','法国',1.22,'dao',.049,.172,'knuckle','slash'],
 ['cutlass','水手短弯刀','西欧',.97,'chop',.071,.09,'cup','slash'],
 ['shamshir','波斯弯刀','伊朗',1.16,'dao',.046,.298,'swan','slash'],
 ['kilij','基利杰弯刀','奥斯曼',1.11,'chop',.072,.21,'swan','slash'],
 ['talwar','塔尔瓦弯刀','印度',1.12,'dao',.064,.172,'wheel','slash'],
 ['khanda','宽刃坎达剑','印度',1.18,'khanda',.089,.014,'wheel','chop'],
 ['gladius','罗马短剑','古罗马',.88,'twin',.082,0,'globe','thrust'],
 ['xiphos','叶形短剑','古希腊',.84,'leaf',.091,.003,'cross','thrust'],
 ['kopis','科庇斯弯刀','古希腊',.91,'kukri',.079,-.095,'knuckle','chop'],
 ['viking','维京剑','北欧',1.15,'twin',.084,.001,'lobed','slash'],
 ['falchion','阔刃弯刀','西欧',1.04,'chop',.082,.039,'cross','chop'],
 ['machete','丛林砍刀','拉丁美洲',.8,'khanda',.075,.052,'flat','chop'],
 ['shotel','镰形弯刀','埃塞俄比亚',1.08,'leaf',.053,.407,'flat','slash'],
 ['khopesh','镰剑','古埃及',.89,'khopesh',.076,.192,'flat','slash']
 ])
 cold('长兵',[
 ['qiang','红缨枪','中国',2.04,'leaf',.064,0,'tassel','thrust'],
 ['guandao','偃月刀','中国',1.88,'chop',.116,.155,'crescent','chop'],
 ['ji','方天画戟','中国',1.94,'spike',.051,0,'ji','thrust'],
 ['ge','青铜戈','中国',1.53,'ge',.061,0,'hook','chop'],
 ['trident','三股叉','多地',1.82,'spike',.032,0,'fork','thrust'],
 ['yari','十字枪','日本',1.89,'spike',.045,0,'cross','thrust'],
 ['naginata','薙刀','日本',1.82,'katana',.066,.14,'disk','slash'],
 ['pike','步兵长矛','西欧',2.35,'spike',.044,0,'socket','thrust'],
 ['halberd','瑞士戟','瑞士',1.93,'spike',.062,0,'axe','chop'],
 ['partisan','翼矛','意大利',1.98,'leaf',.09,0,'wings','thrust'],
 ['boarspear','猎野猪矛','中欧',1.73,'leaf',.088,0,'stop','thrust'],
 ['bill','钩镰枪','英格兰',1.82,'spike',.041,.014,'bill','chop'],
 ['iklwa','祖鲁短矛','南部非洲',1.34,'leaf',.093,0,'wrap','thrust']
 ])
 cold('斧钺',[
 ['tomahawk','战斧','北美',.71,'axe',.161,.116,'spike','chop'],
 ['beard','长胡战斧','北欧',1.01,'axe',.26,.209,'beard','chop'],
 ['dane','丹麦长斧','北欧',1.53,'axe',.293,.251,'dane','chop'],
 ['labrys','双刃斧','爱琴海',1.14,'axe',.217,.245,'double','chop'],
 ['tabar','塔巴尔战斧','波斯',.98,'axe',.207,.155,'spike','chop'],
 ['yue','青铜钺','中国',1.26,'axe',.255,.22,'yue','chop'],
 ['hatchet','手斧','多地',.62,'axe',.127,.135,'block','chop'],
 ['kama','镰','日本',.72,'sickle',.041,.255,'hook','slash']
 ])
 cold('锤棒',[
 ['mace','翼锤','中欧',.93,'mace',.104,.22,'six','chop'],
 ['hammer','战锤','西欧',1.07,'hammer',.097,.27,'beak','chop'],
 ['sledge','双手锤','多地',1.24,'hammer',.17,.33,'square','chop'],
 ['morningstar','晨星锤','欧洲',.99,'ball',.096,.112,'spikes','chop'],
 ['gada','伽陀杵','印度',1.06,'ball',.151,.2,'gold','chop'],
 ['kanabo','金碎棒','日本',1.36,'club',.091,0,'studs','chop'],
 ['quarterstaff','齐眉棍','中国',1.44,'stick',.037,0,'staff','thrust'],
 ['tieJian','四棱锏','中国',1.04,'stick',.052,0,'ribs','chop'],
 ['shillelagh','黑刺李棍','爱尔兰',.94,'stick',.048,0,'knot','slash'],
 ['tonfa','拐棍','琉球',.75,'stick',.04,0,'tonfa','slash']
 ])
 const side=(style,rows)=>{
   for(const [key,name,nation,len,clip,design,finish] of rows){
     const revolver=style==='转轮'
     catalog.push({...catalog[1],key,name,nation,style,len,clip,design,finish,revolver,
       range:Math.round(78*len),delay:(revolver?.284:.184)*len,damage:Math.round((revolver?48:36)*len),
       reload:revolver?1.79:1.24,kick:(revolver?.064:.041)*len,cone:.004/len})
   }
 }
 side('转轮',[
 ['SAA','Colt SAA','美国',1.21,6,'plow','case'],['Python','Colt Python','美国',1.31,6,'vent','nickel'],
 ['Webley','Webley Mk VI','英国',1.19,6,'break','blue'],['M29','S&W M29','美国',1.39,6,'lug','wood'],
 ['M36','S&W M36','美国',.82,5,'snub','blue'],['Nagant','Nagant M1895','比利时',1.09,7,'rod','wood'],
 ['Rhino','Chiappa Rhino','意大利',.99,6,'low','silver'],['Peppers','胡椒盒手枪','欧洲',.87,6,'pepper','brass']
 ])
 side('手枪',[
 ['DEagle','Desert Eagle','以色列 / 美国',1.32,7,'wedge','silver'],
 ['C96','Mauser C96','德国',1.22,10,'broom','wood'],['P08','Luger P08','德国',1.13,8,'toggle','blue'],
 ['P38','Walther P38','德国',1.09,8,'open','blue'],['PPK','Walther PPK','德国',.81,7,'slim','nickel'],
 ['Tokarev','TT-33','苏联',1,8,'round','blue'],['Makarov','PM','苏联',.85,8,'round','red'],
 ['FiveSeven','Five-seveN','比利时',1.06,20,'poly','sand'],['CZ75','CZ 75','捷克',1.04,16,'classic','blue'],
 ['USP','HK USP','德国',1.05,12,'block','black'],['P320','SIG P320','美国',.99,17,'rail','sand'],
 ['Nambu','南部十四式','日本',1.14,8,'nambu','wood']
 ])

 // All long arms use the existing long-weapon carry slot. Components are
 // described by their visible silhouettes and surface treatments.
 const long=(style,rows)=>{
   for(const [key,name,nation,len,clip,stock,fore,mag,optic,finish,end,bore] of rows){
     const bolt=style==='精射',scatter=style==='霰弹枪',smg=style==='冲锋枪',heavy=style==='机枪',arch=style==='弓弩',old=style==='古火器'
     const form=stock==='bull'?'bull':smg?'compact':'rifle'
     const delay=(bolt?.66:old?.85:arch?.48:scatter?.57:smg?.119:heavy?.103:.131)*len
     catalog.push({...catalog[2],key,name,nation,style,len,clip,form,design:'long',stock,fore,mag,optic,finish,end,bore,arch,bolt,old,
       range:Math.round((arch?68:old?75:smg?112:scatter?37:bolt?211:161)*len),
       cone:(scatter?.048:bolt?.0024:smg?.0057:arch?.006:.0046)/len,pellets:scatter?7:1,
       speed:arch?67:bolt?730:scatter||old?310:smg?394:553,reload:arch?.83:old?2.4:scatter?.59:heavy?2.84:1.78,
       force:arch?7:scatter?4:bolt||heavy?9:6,kick:arch?.017:scatter?.102:bolt?.092:smg?.03:.048,
       damage:Math.round((arch?70:old?61:scatter?20:bolt?63:smg?31:heavy?39:36)*len),delay})
   }
 }
 long('冲锋枪',[
 ['M1928','Thompson M1928','美国',.96,40,'drop','vert','drum','ladder','wood',.6,'rib'],
 ['Sten','Sten Mk II','英国',.91,27,'loop','tube','side','loop','steel',.77,'plain'],
 ['PPSh','PPSh-41','苏联',1.02,40,'drop','vent','drum','post','red',.977,'slant'],
 ['PPS','PPS-43','苏联',.86,31,'fold','vent','curve','post','steel',.92,'ring'],
 ['MP40','MP 40','德国',.88,28,'under','tube','stick','post','bakelite',.55,'hook'],
 ['Vector','KRISS Vector','美国',.82,22,'frame','offset','offset','holo','sand',.91,'low'],
 ['MP7','HK MP7','德国',.74,26,'rails','vert','grip','dot','black',.83,'rail'],
 ['MAC10','MAC-10','美国',.58,25,'wire','box','grip','loop','steel',.68,'can'],
 ['Bizon','PP-19 Bizon','俄罗斯',.88,36,'frame','wood','helix','post','black',.76,'plain'],
 ['Suomi','Suomi KP/-31','芬兰',1.07,42,'drop','slot','drum','ladder','walnut',.94,'plain'],
 ['Type100','百式机关短枪','日本',1.03,25,'drop','vent','sideCurve','ladder','wood',.92,'ring'],
 ['Sterling','Sterling L2A3','英国',.82,28,'under','vent','sideCurve','loop','black',.95,'ring']
 ])
 long('步枪',[
 ['AKM','AKM','苏联',1.06,30,'ak','wood','banana','post','red',.65,'slant'],
 ['Type56','56 式','中国',1.1,27,'ak','wood','banana','hood','wood',.61,'spike'],
 ['Type81','81-1 式','中国',1.12,30,'frame','wood','banana','hood','red',.57,'brake'],
 ['QBZ191','QBZ-191','中国',1.03,29,'slide','rail','curve','dot','black',.78,'brake'],
 ['M16','M16A1','美国',1.14,20,'fixed','triangle','short','carry','olive',.78,'cage'],
 ['AR18','AR-18','美国',1.05,26,'fixed','rib','stick','post','black',.74,'cage'],
 ['HK416','HK416','德国',.99,30,'slide','rail','curve','holo','black',.817,'cage'],
 ['SCAR','SCAR-H','比利时',1.06,20,'scar','slot','box','dot','sand',.694,'brake'],
 ['FAL','FN FAL','比利时',1.18,20,'fixed','slot','box','post','walnut',.66,'cage'],
 ['G3','HK G3','德国',1.21,20,'fixed','triangle','box','hood','olive',.76,'cage'],
 ['G36','HK G36','德国',1.08,28,'frame','slot','curve','bridge','black',.81,'cage'],
 ['AUG','Steyr AUG','奥地利',.97,30,'bull','vert','curve','auga','olive',.57,'cage'],
 ['L85','L85A2','英国',.92,28,'bull','rib','stick','scope','olive',.76,'cage'],
 ['Tavor','TAR-21','以色列',.88,28,'bull','slot','curve','holo','sand',.87,'brake'],
 ['Garand','M1 Garand','美国',1.26,8,'drop','service','internal','hood','walnut',.786,'under'],
 ['SKS','SKS','苏联',1.22,10,'drop','wood','short','post','red',.63,'spike'],
 ['M14','M14','美国',1.28,20,'drop','service','box','hood','wood',.72,'under'],
 ['M1Carbine','M1 卡宾枪','美国',1.04,15,'drop','service','stick','hood','walnut',.64,'plain']
 ])
 long('精射',[
 ['SVD','SVD','苏联',1.31,10,'thumb','slot','short','scope','red',.72,'cage'],
 ['M82','M82A1','美国',1.61,10,'metal','square','box','large','steel',.69,'big'],
 ['AWM','AWM','英国',1.36,5,'thumb','long','short','large','olive',.62,'brake'],
 ['M24','M24','美国',1.31,5,'drop','long','internal','scope','black',.51,'taper'],
 ['M40','M40A1','美国',1.35,5,'drop','long','internal','large','olive',.56,'taper'],
 ['TRG','TRG-42','芬兰',1.39,5,'adjust','long','short','large','sand',.66,'big'],
 ['Kar98','Kar98k','德国',1.29,5,'drop','service','internal','post','wood',.821,'plain'],
 ['Mosin','Mosin M91/30','苏联',1.42,5,'drop','service','inner','scope','red',.754,'plain'],
 ['Enfield','Lee-Enfield No.4','英国',1.24,10,'drop','service','short','hood','walnut',.947,'plain'],
 ['Arisaka','三八式','日本',1.44,5,'drop','service','internal','ladder','red',.854,'plain'],
 ['VSS','VSS','苏联',1.03,10,'thumb','wood','short','scope','wood',.52,'can'],
 ['QBU88','QBU-88','中国',1.03,10,'bull','rib','short','scope','black',.712,'brake']
 ])
 long('机枪',[
 ['Lewis','Lewis','英国',1.43,40,'drop','cool','pan','ladder','walnut',.955,'funnel'],
 ['Bren','Bren Mk I','英国',1.32,28,'fixed','tube','top','side','wood',.578,'funnel'],
 ['DP27','DP-27','苏联',1.46,44,'drop','vent','pan','post','wood',.692,'funnel'],
 ['MG34','MG 34','德国',1.38,45,'short','vent','belt','post','bakelite',.9,'funnel'],
 ['MG42','MG 42','德国',1.42,45,'short','slot','belt','post','wood',.93,'cage'],
 ['M60','M60','美国',1.32,42,'metal','rib','case','ladder','black',.64,'cage'],
 ['M249','M249','美国',1.22,46,'frame','rail','case','dot','olive',.684,'brake'],
 ['PKM','PKM','苏联',1.41,43,'thumb','tube','case','post','red',.565,'cage'],
 ['RPK','RPK','苏联',1.23,37,'ak','wood','drum','hood','red',.565,'plain']
 ])
 long('霰弹枪',[
 ['Coach','并列双管','多地',1.11,2,'drop','long','internal','bead','walnut',.54,'double'],
 ['OUnder','上下双管','多地',1.23,2,'drop','long','internal','bead','wood',.571,'stack'],
 ['AA12','AA-12','美国',1.08,12,'fixed','box','drum','bridge','black',.9,'heavy'],
 ['SPAS','SPAS-12','意大利',1.04,7,'fold','slot','internal','post','black',.856,'under'],
 ['M1014','M1014','意大利',1.14,7,'slide','rib','internal','hood','steel',.684,'under'],
 ['KSG','Kel-Tec KSG','美国',.86,10,'bull','rail','internal','dot','olive',.96,'stack']
 ])
 long('古火器',[
 ['matchlock','火绳铳','东亚',1.41,1,'drop','service','internal','bead','red',.898,'match'],
 ['brownBess','燧发滑膛枪','英国',1.65,1,'drop','service','internal','bead','walnut',.88,'flint'],
 ['blunderbuss','喇叭铳','欧洲',1.13,1,'drop','long','internal','bead','wood',.69,'bell'],
 ['Winchester','Winchester 1873','美国',1.29,9,'drop','long','internal','ladder','walnut',.65,'lever']
 ])
 long('弓弩',[
 ['longbow','长弓','英格兰',1,1,'bow','straight','arrow','none','wood',1,'tip'],
 ['recurve','反曲弓','多地',1,1,'bow','recurve','arrow','none','red',1,'tip'],
 ['mongol','复合角弓','蒙古',.94,1,'bow','horn','arrow','none','walnut',1,'tip'],
 ['yumi','和弓','日本',1.11,1,'bow','yumi','arrow','none','wood',1,'tip'],
 ['compound','滑轮复合弓','多地',.98,1,'bow','cam','arrow','none','olive',1,'tip'],
 ['crossbow','木身弩','中国',1.06,1,'cross','straight','arrow','none','wood',1,'tip'],
 ['arbalest','钢臂弩','欧洲',1.19,1,'cross','steel','arrow','none','walnut',1,'tip'],
 ['sportCross','竞技弩','多地',1.02,1,'cross','cam','arrow','none','black',1,'tip']
 ])
}
