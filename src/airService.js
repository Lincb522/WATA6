import * as T from 'three'
import {assembly} from './airHardware.js'
const ink=0x152330,dark=0x223745,glass=0x294651,steel=0x8295a4,ivory=0xf3eee3,orange=0xfcb517,
 blue=0x116393,lime=0xdadb45,red=0xd62c2c,silver=0xc3cbd3

// One batch for the fixed vehicle, one for the moving equipment. A family is
// constructed once on demand and reused by all of its airport stands.
export function service(root,kind){
 const truck=new T.Group();root.add(truck);truck.name='Ramp / '+kind
 const {box,rod,axle,finish}=assembly(truck,kind+' body')
 const ambulance=kind==='rescue',tug=kind==='tug',power=kind==='power'
 const bus=kind==='shuttle',luggage=kind==='freight',guide=kind==='guide'
 const paint=tug||guide?orange:power?lime:ivory
 const w=bus?1.16:guide?.86:.94,b=bus?3.47:ambulance?2.38:tug?1.64:2.08
 const roof=bus?2.87:tug?1.59:guide?1.84:2.19
 const stripe=ambulance?red:guide||tug?ink:blue
 box(ink,0,.392,0,2*w-.18,.228,2*b)
 box(paint,0,.758,0,2*w,.675,2*b)
 box(steel,0,.464,b+.04,2*w+.051,.165,.15)
 box(ink,0,.722,b+.02,w*.76,.312,.06)
 for(let j=0;j<4;j++)box(steel,0,.61+.068*j,b+.054,w*.671,.023,.017)
 axle(w-.051,.343,b-.73);axle(w-.051,.343,-b+.75)
 const cab=bus?b*2:guide?2.61:1.48,h=roof-1.1,z=b-cab*.5-(guide?.654:0)
 box(paint,0,1.06+h*.5,z,2*w-.114,h,cab)
 box(glass,0,1.06+h*.5,z+cab*.5,w*1.72,h*.823,.083,-.051)
 box(paint,0,roof,z,2*w-.056,.127,cab+.138)
 const panes=bus?7:guide?2:1
 if(ambulance)box(ivory,0,1.574,-.81,2*w,1.263,2*b-1.691)
 if(power)box(dark,0,1.28,-.773,w*1.988,.801,2.39)
 for(const s of [-1,1]){
   box(0xfff5c7,s*w*.71,.754,b+.017,w*.335,.187,.068)
   box(red,s*w*.78,.671,-b-.026,.202,.24,.055)
   for(let i=0;i<panes;i++)
     box(glass,s*(w-.044),1.061+h*.5,z-cab*.5+cab*(i+.5)/panes,.052,h*.757,cab/panes-.091)
   box(stripe,s*(w+.007),.956,0,.02,.131,2*b)
   rod(dark,[s*w,1.198,b-.61],[s*(w+.2),1.312,b-.383],.034)
   box(ink,s*(w+.182),1.34,b-.389,.122,.221,.088)
   box(ink,s*(w-.042),1.044,z+.14,.07,.036,.23)
   if(guide||tug){
     const n=guide?18:14
     for(let i=0;i<n;i++)box(ink,s*(w+.012),.847-.153*(i%2),b-(2*i+1)*b/n,.02,.151,2*b/n)
   }
   if(ambulance){
     box(red,s*(w+.017),1.598,-.81,.051,.231,.857)
     box(red,s*(w+.018),1.598,-.81,.051,.83,.237)
     box(red,s*(w+.021),1.198,-.81,.041,.09,2*b-1.732)
   }
   if(power){
     for(let j=0;j<12;j++)box(steel,s*w,1.286,-1.666+j*.154,.053,.517,.069,0,.04,.12)
     rod(ink,[s*(w-.03),1.41,-1.802],[s*(w-.03),1.928,-1.802],.081)
   }
   if(luggage){
     box(blue,s*w,.886,-.725,.068,.347,2.539)
     for(let i=0;i<3;i++){
       const Z=-1.556+i*.771
       box(i===1?orange:silver,s*.43,1.482,Z,.823,.758,.71)
       box(ink,s*.43,1.48,Z,.827,.783,.065)
       box(ivory,s*.632,1.886,Z,.17,.026,.113)
     }
   }
 }
 if(bus){
   box(silver,0,roof+.155,-.72,w*1.41,.24,3.182)
   box(ink,0,roof-.218,b+.073,1.58,.29,.1)
   for(let j=0;j<9;j++)box(orange,-.6+j*.155,roof-.218,b+.139,.095,.123,.026)
 }
 finish()
 const beacon=new T.Mesh(new T.BoxGeometry(.794,.109,.202),new T.MeshBasicMaterial({toneMapped:false}))
 beacon.position.set(0,roof+.108,z+cab*.318);truck.add(beacon)
 const arm=assembly(truck,kind+' service arm')
 if(tug){
   arm.rod(steel,[-.52,0,0],[0,0,1.45],.071)
   arm.rod(steel,[ .52,0,0],[0,0,1.45],.071)
   arm.box(orange,0,0,1.62,.266,.135,.554)
 }else if(guide){
   arm.box(ink,0,.314,0,1.513,.756,.137)
   for(const s of [-1,1])for(let i=0;i<4;i++)arm.box(lime,s*(.536-i*.109),.159+i*.106,.082,.093,.123,.039)
 }else{
   arm.box(paint,0,.494,0,2*w-.055,.98,.083)
   arm.box(stripe,0,.252,-.047,2*w-.034,.123,.028)
   for(const s of [-1,1])arm.box(ink,s*.612,.43,-.069,.117,.048,.03)
 }
 const flap=arm.finish()
 flap.position.set(0,tug?.396:guide?roof+.048:luggage?1.091:1.056,tug?b+.033:guide?z-.884:-b-.06)
 return {truck,beacon,flap,tug,guide}
}
