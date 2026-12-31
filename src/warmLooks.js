import {filmCamera} from './camera.js'
import {climate} from './climate.js'
import {defaults} from './frogCloset.js'
import {departure} from './routes.js'

// Garments, legs and headwear are independent meshes. Pair different items
// on one model, including both positions of the signature glasses.
const suits={
 classic:defaults,
 palm:{top:'palm',bottom:'beach',hat:'sun',accessory:'shades'},
 court:{top:'court',bottom:'sport',hat:'cap',accessory:'phones'},
 zip:{top:'zip',bottom:'cargo',hat:'beanie',accessory:'hoops'},
 stripe:{top:'stripe',bottom:'denim',hat:'bucket',accessory:'neck'},
 hood:{top:'hood',bottom:'sport',hat:'bandana',accessory:'signature'},
 bare:{top:'bare',bottom:'bare',hat:'none',accessory:'none'}
}

// The short blink is timed to the rig's eyelid animation. Firearms must be
// fired as well as held for the unlit muzzle flash to enter the render list.
const shots=[
 {action:'idle',label:'日常穿搭',top:'classic',t:.75},
 {action:'walk',label:'步行与眨眼',top:'zip',t:1.8,pace:.42},
 {action:'run',label:'奔跑',top:'palm',t:2.55,pace:1,angle:.81},
 {action:'jump',label:'跳跃',top:'court',t:3.15,pace:.79,angle:1.03,airborne:true},
 {action:'bat',label:'挥棒',top:'stripe',t:3.9,weapon:0,swing:.63,angle:1.14},
 {action:'pistol',label:'手枪射击',top:'hood',t:4.6,weapon:1,recoil:.83,angle:1.21},
 {action:'shotgun',label:'霰弹枪射击',top:'classic',t:5.4,weapon:2,recoil:.76,angle:1.33},
 {action:'reload',label:'装填',top:'classic',t:6.5,weapon:2,loading:.87,angle:.91},
 {action:'salute',label:'微笑与合照',top:'bare',t:7.25,hello:.72},
 {action:'ride',label:'摩托车驾驶',top:'palm',t:8.15,angle:1.12},
 {action:'pedal',label:'踩踏与按铃',top:'court',t:17},
 {action:'glide',label:'滑翔与伸展',top:'hood',t:30.5}
]

function pose(shot,aspect){
 const {t,action,pace=0,weapon=-1,airborne=false,angle=.15,hello=-1}=shot
 const weather=climate('clear',t)
 const bicycle=action==='pedal'||action==='glide'
 const ride=action==='ride',armed=weapon>=0
 // Move the focus point along +X for the barrel and approach from the
 // player's right. The parked motorcycle stays behind the subject.
 const cx=weapon===2?.64:armed?.39:0
 const cy=bicycle?1.27:ride?1.07:1
 const dist=(bicycle?4.65:ride?4.1:3.85)*Math.max(1,(bicycle||armed||ride?1:.73)/aspect)
 const camera={cam:[cx+Math.cos(angle)*dist,cy+.38,Math.sin(angle)*dist],at:[cx,cy,0],
   fov:39,focus:dist,aperture:.025,weather}
 if(bicycle)return {...filmCamera(t,aspect),...camera,roll:0}

 const x=-641,y=airborne?.29:.048,z=2.65
 const phase=2.7*t,speed=ride?8:pace*4
 // Same street state as on foot, isolated from the live physics session.
 const world={x,y,z,a:0,time:t,floor:0,grade:0,foot:!ride,pace,stride:phase,airborne,
   weapon,swing:shot.swing||0,recoil:shot.recoil||0,loading:shot.loading||0,
   pointing:weapon>0?1:0,aim:.06,elevation:-.035,pan:.08}
 if(!ride)world.park={x:x-5,y:.048,z,a:0,grade:0}
 const course=Object.assign(departure('chopper'),{
   preview:true,contactsId:-1,dt:1/60,t,world,speed:ride?speed:0,travel:speed*t
 })
 return {...camera,t,x,y,z,phase,speed,hello,course,look:armed?0:-.09,joy:ride?.73:0}
}

export function lookScenes(){
 return [false,true].flatMap(female=>shots.map(shot=>{
   const {action,label,t}=shot,outfit={...suits[shot.top]}
   const bike=action==='pedal'||action==='glide'
   return {mode:'look',group:female?'女奶蛙衣柜':'男奶蛙衣柜',label,action,female,outfit,t,
     id:bike?'bike':'chopper',region:bike?'bay':'mesa',weather:'clear',seat:false,
     frame(scene,aspect=16/9){
       scene.setFemale(female)
       scene.setOutfit(outfit,female)
       return pose(shot,aspect)
     }}
 }))
}
