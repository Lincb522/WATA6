import {mix,smooth,clamp} from './model.js';
export const climates={
 clear:{name:'晴空',rain:0,storm:0,wind:.22,wet:0,dusk:0,fog:0,cover:0},
 clouds:{name:'多云',rain:0,storm:0,wind:.49,wet:0,dusk:0,fog:.06,cover:.57},
 mist:{name:'海雾',rain:0,storm:0,wind:.11,wet:.31,dusk:0,fog:.93,cover:.37},
 shower:{name:'阵雨',rain:.59,storm:0,wind:.61,wet:.89,dusk:0,fog:.17,cover:.749},
 thunder:{name:'雷雨',rain:1,storm:1,wind:1,wet:1,dusk:0,fog:.22,cover:1},
 clearing:{name:'雨霁',rain:.034,storm:0,wind:.35,wet:.83,dusk:0,fog:.072,cover:.27,bow:1},
 sunset:{name:'晚霞',rain:0,storm:0,wind:.18,wet:.075,dusk:1,fog:0,cover:.04},
 blue:{name:'月夜',rain:0,storm:0,wind:.191,wet:.39,dusk:0,fog:0,cover:.065,night:1}
};
for(const c of Object.values(climates)){c.night??=0;c.bow??=0}
export const parameters=['rain','storm','wind','wet','dusk','fog','cover','night','bow'];
export function climate(id,t=0){
 let w=climates[id]||climates.clear;
 return {...w,flash:lightning(t)*w.storm,drift:t*(.00031+.00138*w.wind)};
}
export function lightning(t){
 let x=(t+7.12)%24.7;
 const bolt=s=>s<0?0:smooth(0,.064,s)*Math.exp(-5.6*Math.max(0,s-.067));
 return Math.min(1,bolt(x-1.15)+bolt(x-1.443)*.51+bolt(x-9.14)+bolt(x-19.83)*.83);
}
