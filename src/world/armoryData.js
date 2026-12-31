// These are game balance values. Keep the legacy slot ids for saves, drops and inputs.
export const armsCatalog=[
 {id:'bat',name:'球棒',range:2.25,delay:.51,force:12,damage:46},
 {id:'pistol',name:'手枪',range:87,delay:.19,force:5,damage:38,clip:12,reload:1.12,speed:333,pellets:1},
 {id:'shotgun',name:'霰弹枪',range:41,delay:.74,force:4,damage:22,clip:6,reload:.57,speed:294,pellets:8}
].map((a,slot)=>({...a,slot,key:a.id,style:['近战','手枪','霰弹枪'][slot],nation:'标准',len:1}))
const models=[
 ['G17','奥地利','手枪',17,31,.159,82,1.04,.033,.0049,.94,0x94bbde],
 ['92FS','意大利','手枪',15,37,.21,97,1.21,.043,.0038,1.07,0xffd198],
 ['P226','瑞士','手枪',13,43,.24,106,1.28,.054,.003,1.02,0xb0f7d9],
 ['M1911','美国','手枪',8,56,.31,92,1.4,.068,.0042,1.13,0xff9466],
 ['MP5','德国','冲锋枪',26,23,.088,79,1.48,.027,.007,.76,0xa4b0da,'compact'],
 ['UZI','以色列','冲锋枪',24,26,.113,69,1.24,.031,.008,.63,0xb8d795,'compact'],
 ['P90','比利时','冲锋枪',36,19,.073,86,1.73,.022,.006,.73,0xedc995,'bull'],
 ['QBZ-95','中国','步枪',28,36,.123,156,1.89,.041,.0039,.97,0x9cd6af,'bull'],
 ['FAMAS','法国','步枪',24,32,.099,142,1.94,.039,.0043,.93,0x92a9d6,'bull'],
 ['M4','美国','步枪',30,34,.116,165,1.8,.043,.0032,1.02,0xffce94,'rifle'],
 ['AK-74','俄罗斯','步枪',27,44,.149,152,2.11,.058,.0042,1.13,0xff9067,'rifle'],
 ['SG 550','瑞士','步枪',20,47,.168,193,1.96,.051,.0025,1.19,0xc8e5ab,'rifle'],
 ['M870','美国','霰弹枪',5,25,.86,46,.63,.11,.053,1.09,0xffa45b],
 ['M3','意大利','霰弹枪',7,16,.61,38,.49,.077,.045,.94,0x92cbea]
]
for(const [name,nation,style,clip,damage,delay,range,reload,kick,cone,len,color,form] of models){
 const slot=style==='手枪'?1:2
 armsCatalog.push({...armsCatalog[slot],slot,key:name,name,nation,style,clip,damage,delay,range,reload,kick,cone,len,color,form,
   speed:form?490+range:armsCatalog[slot].speed,pellets:style==='霰弹枪'?8:1,force:form?3+kick*48:armsCatalog[slot].force})
}
import {addCollection} from './armoryCollection.js'
addCollection(armsCatalog)
export const gunByKey=new Map(armsCatalog.map(a=>[a.key,a]))
export function gunFor(slot,key){
 const a=gunByKey.get(key)
 return a?.slot===slot?a:armsCatalog[slot]
}
