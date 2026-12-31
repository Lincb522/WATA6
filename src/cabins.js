import {civilCab} from './civilCab.js';
import {cabinStructure} from './cabStructure.js';
import {airCab,spaceCab} from './cabFlight.js';
import {marineCab} from './cabMarine.js';
import {P,B,stick,display,ink,green,vents,M,R,L,carbon,satin,hardware,nickel,rim,red,teal,ivory,gold,brass} from './cabControls.js';
import {street,roadCab} from './cabStreet.js';

// Paint, brightwork and interior fittings are keyed to the machine's
// exterior. Each layout shares the physical screen location used by the HUD.
const marine={
 speedboat:[0x1770bb,rim],sail:[0xffd569,brass],catamaran:[0x1a94ac,rim],sub:[0xf5ba24,brass],
 liner:[ivory,brass],tug:[0xb63227,brass],destroyer:[0x54758b,nickel],carrier:[gold,nickel],
 trawler:[0x1e7774,brass],lifeboat:[0xff6526,ivory],ferry:[0xe34823,rim],paddle:[0x983528,brass],
 clipper:[0x75532f,brass],hover:[0x84b743,nickel],kayak:[gold,0x272e36],trimaran:[red,nickel],
 cargo:[0x2085a4,nickel],icebreaker:[0xe65424,rim]
};
const wings={
 plane:[0xce181b,brass],jet:[gold,nickel],heli:[0xf45123,rim],balloon:[0xb33c21,brass],blimp:[0x076961,brass],
 glider:[0x008577,rim],biplane:[0xf3ad24,brass],floatplane:[0x078681,ivory],
 cargojet:[0x68715c,nickel],tiltrotor:[0x38b5bc,nickel],autogyro:[0xd7e41a,brass],canard:[0xfa376c,rim],
 flyingwing:[0x7ca5ca,nickel],rescue:[0xffad27,nickel],solar:[gold,rim],j35:[0xd33e26,nickel],f35:[0x8fb3c9,nickel]
};
const vacuum={
 shuttle:[0x378cb1,rim],rocket:[red,ivory],starship:[0x1a222e,ivory],capsule:[0xdf561d,rim],starliner:[teal,brass],
 probe:[0xeea741,gold],sailship:[0x37b5bb,brass],interceptor:[0xd8253d,nickel],saucer:[0x40ffe3,rim],
 rover:[gold,rim],moonbuggy:[0xd48127,nickel],crawler:[0xf0c540,rim],hopper:[0x43c2e6,rim],drill:[0xf39f36,nickel]
};
function armoredCab(k){
 const m=k.body,plate=0x465345
 // Vision blocks, dipped upper armour, bolted liners and two hand controls.
 display(k,true)
 m.box(R,ink,[0,-.349,-.946],[2.303,.426,.179],.033)
 m.box(P,plate,[0,.607,-.957],[2.65,.524,.202],.031)
 m.box(R,carbon,[0,.364,-.84],[2.32,.085,.112],.026)
 m.box(P,plate,[0,.449,-.814],[.536,.138,.096],.012)
 m.text('DRIVER   /   01',0,.457,-.762,.205)
 for(const s of [-1,1]){
   m.box(P,plate,[s*.714,-.296,-.872],[.579,.323,.144],.022)
   m.box(R,carbon,[s*.731,.104,-.91],[.058,.56,.136],.011)
   m.box(M,satin,[s*.697,.085,-.844],[.021,.53,.039],.005)
   m.box(L,ink,[s*.7,-.106,-.867],[.581,.047,.118],.011)
   for(let i=0;i<8;i++){
     const x=s*(.06+i*.115)
     m.screw(x,.352,-.781,.011,nickel)
     m.box(P,carbon,[x,.297,-.933],[.052,.022,.037],.004)
   }
   for(let j=0;j<5;j++){
     const x=s*(.486+j*.066)
     m.box(R,ink,[x,-.214,-.792],[.056,.088,.027],.009)
     m.box(B,j===1?gold:green,[x,-.192,-.773],[.029,.012,.009])
     m.box(M,nickel,[x,-.231,-.768],[.026,.031,.024],.003)
   }
   vents(m,s*.641,-.349,-.79,.28,.097,7)
   stick(k,s,s<0?'throttle':'stick',.336,-.34,-.477)
 }
}
export function cabin(id,sharedMaterials,armored=false){
 if(id==='airliner'||id.startsWith('civil/'))return civilCab(id==='airliner'?undefined:id.slice(6),sharedMaterials)
 const [accent,trim]=street[id]||marine[id]||wings[id]||vacuum[id]||[];
 if(!accent)throw new RangeError('Unknown cockpit '+id);
 const k=hardware(id,armored?{accent:0x72926f,trim:0x8b9085}:{accent,trim},sharedMaterials);
 if(armored)armoredCab(k);
 else if(street[id])roadCab(k);
 else if(marine[id])marineCab(k);
 else if(wings[id])airCab(k);
 else spaceCab(k);
 if(!['bike','chopper','superbike','vespa','sidecar','quad','jetski','kayak'].includes(id)){
   const m=k.body;
   m.box(R,carbon,[0,-.869,-.976],[2.44,.845,.155],.024);
   m.box(L,satin,[0,-.609,-.855],[.787,.175,.091],.013);
   for(const side of [-1,1]){
     for(let i=0;i<8;i++)m.box(R,carbon,[.663*side,-.531-.031*i,-.881],[.391,.017,.055],.006);
     for(let i=0;i<4;i++)m.screw(side*.345,-.545-i*.042,-.799,.008);
     m.box(M,trim,[side*.399,-.69,-.847],[.014,.371,.087],.004);
   }
   for(let i=0;i<3;i++)m.box(R,carbon,[0,-.58-.033*i,-.801],[.573,.012,.041],.004);
 }
 cabinStructure(k);
 return k.finishKit();
}
