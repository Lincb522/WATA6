// Two independent wardrobes. All geometry and colours are chosen by the
// player; changing transport, camera, map or weather has no effect here.
import * as T from 'three'
import {mat,ball,mesh,line,PI,tau,cos,sin} from './model.js'

export const defaults={top:'classic',bottom:'denim',hat:'none',accessory:'signature'}
export const pieces={
 top:['classic','palm','court','zip','stripe','hood','bare'],
 bottom:['denim','cargo','sport','beach','bare'],
 hat:['none','cap','beanie','sun','bandana','bucket'],
 accessory:['signature','none','shades','phones','neck','hoops']
}
const tops={
 classic:[[0x161928,0xff582e,0xdc68fe,0],[0xd92768,0xffc5bd,0x611833,.93]],
 palm:[[0x0e776f,0xffcb61,0xf0f4d9,.42],[0xff847a,0xfff0c8,0x961b66,.34]],
 court:[[0xb61f34,0xfff1da,0x1e2740,0],[0x4939a4,0x83e9f9,0xffb896,0]],
 zip:[[0x1e2f45,0x5fead2,0xa9dfff,.93],[0x39b2aa,0xf6f6ec,0x66285d,.90]],
 stripe:[[0xffeee1,0x174277,0xeb744b,.49],[0xead8ff,0x9d4395,0xe72475,.32]],
 hood:[[0x30293f,0xb8e77c,0x110e1c,.948],[0x9b67da,0xffb775,0x67369a,.94]],
 bare:[[0,0,0,0],[0,0,0,0]]
}
const bottoms={
 denim:[[0x27283f,0x746684,0xc8a77b,.39],[0x52547f,0xb1a9c0,0xd3a667,.343]],
 cargo:[[0x526149,0x2f3c28,0xd8b578,.937],[0xb98f6e,0x745055,0xffdd97,.86]],
 sport:[[0x20368f,0xf9e6da,0xe55745,.348],[0xa52765,0xffe3cc,0x582354,.295]],
 beach:[[0x0f938b,0xf8d267,0x224668,.46],[0xf8733e,0xffe39d,0x992961,.322]],
 bare:[[0,0,0,0],[0,0,0,0]]
}
export const materialCut=(fit,female,legs=false)=>(legs?bottoms[fit.bottom]:tops[fit.top])[+female]
export function surfacePrint(style,female,x,y,u,v,base,trim,thread){
 const a=Math.abs(x),b=Math.abs(y),edge=Math.min(u,1-u),hem=Math.min(v,1-v)
 const overlap=style==='palm'||style==='zip'
 if(hem<.039||overlap&&edge<.012)return trim
 if(hem<.055||overlap&&edge<.021)return thread
 if(style==='palm'){
   const leaf=1.6*sin(12*x+7*y)+sin(17*y-3*x)
   const X=((x+1.73+.19*Math.floor(3*v))%.41)-.205,Y=(v%.33)-.155
   if(Math.hypot(X,Y)<.071+.019*cos(5*Math.atan2(X,Y)))return Math.hypot(X,Y)<.022?base:trim
   if(Math.abs(leaf)<.31&&cos(16*y+x*8)>.11)return thread
 }else if(style==='stripe'){
   if(sin(v*PI*(female?15:11))>.014)return trim
   if(v>.77&&v<.796)return thread
 }else if(style==='court'){
   if(a>.765&&a<.857||a>1.146&&a<1.183)return thread
   const badgeX=(u<.5?-1:1)*edge*6.95
   if(Math.abs(badgeX)<.302&&b<.138){
     const d=Math.abs(Math.abs(badgeX)-.126)
     const stroke=d<.093&&(b>.095||d>.053||badgeX>0&&b<.018)
     if(stroke&&!(badgeX>.158&&y>.021&&y<.095))return trim
   }
   // Two-colour varsity number 06, centred on the back.
   const d=Math.abs(a-.186)
   if(d<.151&&b<.254){
     if(x<0&&d<.068&&b<.167||x>0&&d<.071&&Math.abs(y+.107)<.075||x>0&&y>.021&&y<.167&&a>.122)return base
     return d>.121||b>.226?thread:trim
   }
 }else if(style==='zip'){
   const seam=Math.abs(y+.092-.42*(female?x:a))
   if(seam<.065||Math.abs(seam-.121)<.017)return seam>.036?trim:thread
   if(a>.936&&Math.abs(y+.241)<.019)return trim
 }else if(style==='hood'){
   const pocket=.133+.079*Math.min(1,Math.max(0,(-y-.098)*3.96))
   if(y<-.118&&y>-.362&&edge<pocket)return pocket-edge<.011||y>-.141?trim:thread
   if(a<.54&&Math.abs(y+.173)<.134){
     if(Math.abs(y+.163+.163*cos(x*7))<.034||Math.abs(y+.22+.166*cos(x*7))<.023)return trim
   }
   if(female&&Math.abs(Math.sin(x*18)*Math.cos(y*13))>.971)return thread
   if(!female&&a>1.126&&b<.211)return thread
 }
 return base
}

export function makeAccessories(kit,hat,item,female){
 const shell=mat(female?0xde3378:0x161e38,.52)
 const accent=mat(female?0xffdab1:0xf3ad39,.37,.19)
 const secondary=mat(female?0x763366:0x117c83,.57)
 const metal=mat(female?0xfcba8b:0xe8b762,.18,.76)
 const black=mat(0x11172c,.18,.28)
 const cap=(m,x,y,z,w,h,d)=>ball(kit,m,x,y,z,w,h,d,true)
 const cord=(m,points,r)=>line(kit,m,points,r,18,7)
 if(hat==='cap'){
   cap(shell,-.021,.194,0,.217,.093,.207)
   cap(secondary,-.024,.162,0,.222,.033,.212)
   cap(shell,female?.145:-.186,.146,0,.152,.017,.181).rotation.z=female?-.104:.181
   cap(accent,-.024,.287,0,.021,.012,.021)
   cap(accent,.183,.209,0,.012,.028,.032)
 }else if(hat==='beanie'){
   cap(secondary,-.021,.165,0,.235,.148,.221)
   cap(accent,-.021,.131,0,.235,.041,.233)
   cap(shell,-.021,.142,0,.232,.024,.236)
   cap(accent,-.073,.331,0,.057,.052,.058)
 }else if(hat==='sun'||hat==='bucket'){
   const wide=hat==='sun'
   const top=wide?mat(female?0xf7cf8a:0xbd8348,.76):secondary
   const R=wide?.354:.274
   const brim=mesh(kit,new T.CylinderGeometry(.208,R,wide?.038:.068,32),top,-.018,.151)
   brim.scale.z=female?1.086:1
   cap(top,-.009,.221,0,.208,.095,.204)
   cap(wide?shell:accent,-.018,.195,0,.215,.029,.206)
   if(wide&&female)for(let i=0;i<6;i++)cap(shell,-.02+.032*cos(i*1.047),.213+.035*sin(i*1.047),.197,.018,.021,.023)
 }else if(hat==='bandana'){
   cap(shell,-.024,.158,0,.245,.067,.219)
   for(const s of [-1,1])cap(accent,-.251,.131,s*.057,.13,.029,.05).rotation.z=s*.32
   for(let i=0;i<13;i++){
     const a=i*tau/13
     cap(accent,-.024+.244*cos(a),.158,.218*sin(a),.012,.011,.012)
   }
 }
 if(item==='shades'||item==='signature'&&female){
   const raised=item==='signature'&&hat==='none'
   const rim=item==='signature'?shell:female?metal:secondary
   for(const s of [-1,1]){
     const side=s*(raised?.104:.13)
     const x=raised?.13:.216,y=raised?.195:.036,pivot=raised?.76:.184
     const shape=(m,X,Y,Z,w,h,d)=>{
       const g=cap(m,X,Y,Z,w,h,d)
       g.rotation.set(0,-s*(raised?.33:.453),pivot,'YXZ')
     }
     shape(rim,x,y,side,.023,raised?.074:.098,raised?.102:.126)
     shape(black,x+.014,y+(raised?.007:0),side+s*.005,.019,raised?.061:.083,raised?.089:.11)
     shape(accent,x+.029,y+.028,side,.007,.006,.042)
     cord(rim,[[x-.02,y-.009,s*(raised?.173:.223)],[.013,.084,s*.235],[-.136,.029,s*.213]],.008)
   }
   const x=raised?.155:.279,y=raised?.207:.039
   cord(rim,[[x,y,-.044],[x+.011,y+.006,0],[x,y,.044]],.011)
 }else if(item==='phones'){
   for(const s of [-1,1]){
     cap(black,-.092,-.013,.231*s,.088,.098,.043)
     cap(shell,-.092,-.013,.261*s,.079,.083,.026)
     cap(accent,-.092,-.013,.286*s,.052,.052,.018)
     cap(secondary,-.092,-.013,.299*s,.031,.031,.012)
   }
   cord(black,Array.from({length:27},(_,i)=>{
     const a=PI*i/26
     return [-.094+.043*sin(a),(hat==='none'?.234:.32)*sin(a)-.019,.243*cos(a)]
   }),.018)
 }else if(item==='hoops'){
   for(const s of [-1,1]){
     const ring=mesh(kit,new T.TorusGeometry(female?.057:.041,.0087,7,24),metal,-.024,-.126,s*.258)
     ring.rotation.y=-s*.53
     cap(metal,-.024,-.076,s*.248,.016,.019,.018)
   }
 }
}
