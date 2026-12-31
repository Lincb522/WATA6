// A room is addressed by its surveyed façade, not by its current renderer
// or draw order. Every shop shares hours with the door sign and island chart.
export const brands=[
 ['LUNA','月光咖啡',0xbc653d,0x294338,'烘焙坊的海盐卷，配这杯浓缩刚好。','浓缩咖啡',18,'冰椰拿铁',28,'月相咖啡杯',86],
 ['STEREO','黑胶唱片',0xb53c63,0x312447,'架子左边是现场录音，右边是本地乐队。','柠檬苏打',15,'冷萃红茶',22,'首版黑胶唱片',135],
 ['SOLEIL','日光面包房',0xcd8c3b,0x723729,'海盐卷刚出炉，当心烫手。','海盐面包',14,'黄油牛角包',19,'黄铜面包徽章',64],
 ['BREAK','浪尖冲浪社',0x198d91,0x153c51,'西风退潮，白帆港今天的浪最漂亮。','青柠电解饮',16,'热带能量棒',24,'手绘短板模型',160],
 ['MARÉE','潮汐酒馆',0x3c7399,0x1e3247,'吧台还有位子。来点今晚的特调？','柚子气泡水',23,'海盐薯条',32,'潮汐纪念杯',98],
 ['VINYL 66','海湾音乐厅',0xaa5491,0x45263d,'傍晚来听彩排，记得留好手环。','蜜桃冰茶',19,'焦糖爆米花',21,'后台纪念手环',90],
 ['MERCATO','沿岸鲜果',0x719342,0x30412d,'清晨刚卸下船，芒果甜得很。','鲜切芒果',12,'冷压果汁',18,'手编海草篮',65],
 ['CIRRUS','云端滑板',0xc4aa39,0x1c3439,'街对面的小广场，晚上也有灯。','冰镇汽水',13,'谷物脆片',17,'联名迷你滑板',142]
]
const goods=brands.map((b,i)=>[0,1,2].map(j=>Object.freeze({
 id:'arcade-'+i+'-'+j, name:b[5+j*2],price:b[6+j*2],brand:i,permanent:j===2,
 recover:[25,40,0][j],description:j===2?'永久收藏':('恢复 '+[25,40][j]+' 体力')
})))
export const streetCatalog=goods.flat()
export const storeGoods=id=>goods[id]||[]
export function addresses(town,terrain){
 const list=[]
 for(const o of town.obstacles){
   const {x,z,w,h,d}=o
   let name,type,brand,s=1,offset=0,front
   if(z<0&&z>=-86&&w>=8&&d>=9&&h>3){
     front=town.fronts.find(f=>f.x===x&&Math.abs(f.z-z-d/2)<.05)
     if(front){
       name=front.name;type='shop';brand=front.brand
       const bays=Math.max(3,Math.round(w/3.1))
       if(bays%2===0)offset=w/(2*bays)
     }else{
       type='flat';name=(z< -55?'山景公寓':'棕榈公寓')+' '+String(list.length+1).padStart(3,'0')
     }
   }else if(x===-586&&z===-27){type='clock';name='钟楼 · 报时室'}
   else if(x===733&&z===1015&&h>30){type='beacon';name='南岬灯塔 · 守望室'}
   else if(x===734&&z===1002){type='flat';name='守塔人小屋';s=-1}
   else if(x===-1250&&z===-765){type='observatory';name='星海天文台'}
   else if(x===-1274&&z===-765){type='lab';name='天文台 · 观测档案馆'}
   else if(z===-1108&&w===73){type='terminal';name='海风机场 T2 · B0'+(5+Math.round((x-120)/73));s=-1}
   else if(z===-939&&w>80){type='terminal';name='海风机场 T1 · '+(x<450?'西厅':'东厅');offset=5}
   else if(z===-933&&w===75){type='hangar';name='机务维修库 '+(list.filter(a=>a.type==='hangar').length+1);s=-1}
   else if(z===-965&&x===386){type='tower';name='海风塔台 · 值班室'}
   else if(x>=880&&z< -95&&z>=-200&&h>47&&w>20){type='hotel';name='东岸酒店 · '+(list.filter(a=>a.type==='hotel').length+1)+' 号楼'}
   else if(z>10&&z<25&&w>12&&h>4){type='shop';name=x< -500?'沙滩咖啡屋':'码头小酒馆';brand=x< -500?0:4;s=-1}
   else if(z>10&&z<25&&w>5&&h>4){type='lifeguard';name='海滨救生站';s=-1;offset=-1.4}
   else continue
   const id=type+'-'+Math.round(x)+'-'+Math.round(z)
   const entry={x:x+s*offset,z:z+s*d/2}
   list.push({o,id,front,name,type,brand,s,offset,entry})
 }
 for(const o of terrain?.obstacles||[]){
   if(o.d!==7.7||o.h!==5.5||o.w<9)continue
   list.push({o,id:'farm-'+Math.round(o.x)+'-'+Math.round(o.z),s:1,offset:0,
     name:'山间农舍',type:'farm',entry:{x:o.x,z:o.z+o.d/2}})
 }
 return list
}
