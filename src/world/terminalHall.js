// Origin is the concourse centre, +Z is curbside. A continuous accessible
// aisle links bag drop, a physical inspection lane and the departure gate.
import * as T from 'three'
import {terminalRoof,departurePanel} from './terminalArchitecture.js'
import {Stonework} from './settlements.js'
const {abs,cos,sin,PI}=Math
const blue=0x18416a,ink=0x111f32,slate=0x465970,white=0xedf3f8,wood=0xb07b53,gold=0xffba47
const steel=0x969da5,ice=0x75c8ea,mint=0x52e9cb
const both=[-1,1]
const trim=(s,n)=>String(s??'').slice(0,n)

// Live panels are drawn once per booking/phase, not every frame.
function information(root,painted,canvas,x,y,z,w,h){
 const geo=new Stonework(),c=canvas(768,246)
 geo.front(white,x,y,z,w,h)
 const mat=painted(root,geo,c,'Terminal · boarding information')
 let prior=''
 return (ticket,state)=>{
   const key=ticket?[ticket.code,ticket.departure,ticket.passengers,ticket.model,ticket.gate,ticket.destination,state].join('/'):'departures'
   if(!c||prior===key)return
   prior=key
   c.fillStyle='#09172b';c.fillRect(0,0,768,246)
   c.fillStyle='#ffbd4c';c.fillRect(0,0,768,9)
   c.fillStyle='#192f49';c.fillRect(0,158,768,88)
   c.textAlign='left';c.textBaseline='middle'
   c.font='bold 28px system-ui';c.fillStyle='#ffca72'
   c.fillText(ticket?trim(ticket.code,16)+'   /   '+trim(ticket.departure,24):'奶蛙航空    /    WATA  AIR',26,50,462)
   c.textAlign='right';c.fillStyle='#75ffd8'
   c.fillText(ticket?state:'出发   DEPARTURES',740,50,226)
   c.textAlign='left';c.font='bold 58px system-ui';c.fillStyle='#ffffff'
   c.fillText(ticket?trim(ticket.destination,34):'国内出发',25,112,500)
   c.textAlign='right';c.fillStyle='#ffbb45'
   c.fillText(ticket?trim(ticket.gate,10):'↑',740,111,180)
   c.textAlign='left';c.fillStyle='#beddee';c.font='bold 33px system-ui'
   c.fillText(ticket?trim(ticket.model,30):'值机    /    安检    /    候机',26,198,516)
   c.textAlign='right';c.fillStyle='#fff'
   c.fillText(ticket?String(ticket.passengers)+' 位旅客':'GATES',740,198,166)
   mat.map.needsUpdate=true
 }
}
export function terminalHall({root,a,W,D,H,m,glow,block,card,canvas,painted,plant,table,counterZ,design,board}){
 const blue=design.color
 const lane=a.offset||0,securityZ=1.25,gateZ=-D+4.9
 const gray=0xd6dbe1
 const clerks=[lane+2.01,lane-4.7,lane+8.1,lane-11.35]
 const signs=[]
 const bar=(...args)=>m.box(...args)
 const desk=(x,z,label,i)=>{
   bar(ink,x,.59,z,2.83,1.18,.96)
   bar(blue,x,.63,z+.48,2.77,.94,.046)
   // Recessed kick plate, brushed corners and slatted timber apron.
   bar(steel,x,.143,z+.49,2.82,.083,.072)
   for(let j=0;j<17;j++)bar(design.wood,x-.46+j*.109,.61,z+.513,.083,.81,.055)
   for(const s of both)m.column(steel,x+1.365*s,.113,z+.483,1.065,.057,.062,8)
   bar(white,x,1.19,z,2.92,.092,1.127)
   bar(slate,x-.809,1.244,z+.4,.915,.019,.157)
   bar(white,x-.58,1.26,z+.395,.26,.01,.119)
   for(let j=0;j<6;j++)bar(ink,x-.65+j*.03,1.267,z+.395,.013,.004,.089)
   m.column(steel,x+1.17,1.236,z+.34,.035,.088,.061,9)
   m.column(slate,x+1.17,1.271,z+.34,.16,.04,.033,8)
   glow.column(mint,x+1.17,1.431,z+.34,.039,.045,.038,8)
   glow.box(gold,x,1.06,z+.51,2.8,.037,.057)
   bar(slate,x-.76,1.39,z,.09,.37,.115)
   bar(ink,x-.76,1.66,z,.71,.48,.109)
   bar(0x234e60,x-.76,1.66,z+.061,.65,.42,.022)
   glow.front(ice,x-.76,1.762,z+.076,.55,.041)
   for(let k=0;k<4;k++)glow.front(k===1?mint:ice,x-.869,1.68-.049*k,z+.076,.289,.014)
   bar(white,x-.56,1.618,z+.075,.136,.136,.009)
   for(let u=-2;u<=2;u++)for(let j=-2;j<=2;j++)if((u*j+2*u+j)%3)bar(ink,x-.56+u*.021,1.618+.021*j,z+.083,.021,.021,.01)
   bar(ink,x+.74,1.258,z+.18,.36,.046,.314)
   bar(gray,x+.74,1.292,z+.13,.21,.014,.144)
   for(let k=0;k<3;k++)bar(0x8995a3,x+.52,1.284+.024*k,z-.23,.395,.021,.236)
   block(x,.62,z,2.88,1.24,1.06)
   block(x,.89,z-.95,.94,1.78,.91)
   if(i!==undefined){
     for(const side of both)bar(steel,x+side*1.15,(H+4.58)/2,z-.54,.039,H-4.58,.039)
     bar(ink,x,4.19,z-.612,3.28,1.32,.199)
     bar(steel,x,3.495,z-.65,3.39,.084,.325)
     glow.box(design.trim,x,3.462,z-.49,3.16,.045,.057)
     card(x,4.19,z-.438,3.18,1.22,label,design.iata+'   /   CHECK-IN   ·   '+design.number)
     const bag=x+1.97
     bar(slate,bag,.18,z,1.08,.34,3.35)
     for(let j=0;j<17;j++)bar(steel,bag,.358,z+(j-8)*.188,.91,.044,.04)
     block(bag,.26,z,1.125,.52,3.37)
     for(const s of both)bar(steel,bag+s*.506,.401,z,.044,.16,3.33)
   }else card(x,3.59,z-.37,3.76,.94,label,'BOARDING   /   GATE')
 }
 function luggage(u,y,v,i){
   const coat=[0xcb684f,blue,0xe49638,0x467d76][i%4]
   bar(coat,u,y+.412,v,.534,.729,.339)
   bar(ink,u,y+.412,v,.546,.74,.034)
   for(const s of both){
     bar(slate,u+s*.106,y+.87,v-.075,.027,.24,.032)
     bar(ink,u+s*.184,y+.057,v,.072,.115,.061)
   }
   bar(ink,u,y+1.01,v-.075,.253,.044,.041)
   for(let j=-2;j<=2;j++)bar(white,u+j*.091,y+.397,v+.175,.017,.562,.007)
 }
 terminalRoof({W,H,D,m,glow,block,lane,design,board,root})
 for(const q of both){
   m.floor(blue,lane+q*.941,.014,0,.122,D*2-1.2)
   m.floor(gold,lane+q*1.05,.016,0,.053,D*2-1.2)
   for(let i=0;i<6;i++){
     const v=(D-2)*(i/3-1)+1.53
     m.rod(white,[lane,.018,v-.164],[lane+q*.36,.018,v+.172],.042,.042,4,false)
   }
 }
 clerks.forEach((x,i)=>desk(x,counterZ,'值机  0'+(i+1),i))
 for(const s of both){
   const X=lane+s*18
   bar(ink,X,4.13,counterZ-.17,8.98,4.05,.245)
   departurePanel({design,root,canvas,painted,x:X,z:counterZ,offset:s>0?0:7})
   for(const u of [X-3,X+3])bar(slate,u,2.29,counterZ-.16,.184,4.58,.26)
   for(const x of [16.55,22.81])plant(lane+s*x,counterZ+1.5,.58)
   // Queue rails and retractable ribbons in front of passenger services.
   for(const j of [4.2,9.5]){
     const u=lane+s*j
     for(const q of [1.42,3.78,6.14]){
       m.column(steel,u,.013,counterZ+q,.983,.039,.039,7)
       m.column(ink,u,.014,counterZ+q,.069,.162,.146,9)
     }
     bar(blue,u,.882,counterZ+3.78,.037,.092,4.72)
     block(u,.49,counterZ+3.78,.106,.98,4.8)
   }
 }
 // Full-width security fence. The sliding door owns a separate Rapier body.
 for(const s of both){
   const gap=1.22,width=W-s*lane-gap,x=lane+s*(gap+width/2)
   bar(blue,x,.53,securityZ,width,1.04,.166)
   bar(steel,x,1.11,securityZ,width,.088,.195)
   for(let k=0;k<width;k+=2.74){
     const u=lane+s*(gap+k)
     bar(slate,u,1.34,securityZ,.101,2.68,.176)
   }
   bar(steel,x,2.64,securityZ,width,.095,.18)
   block(x,1.31,securityZ,width,2.62,.211)
   const u=lane+s*1.136
   bar(ink,u,1.47,securityZ,.271,2.94,1.107)
   bar(steel,u,1.59,securityZ+.56,.13,2.49,.051)
   block(u,1.49,securityZ,.273,2.98,1.11)
   bar(slate,lane+s*2.37,1.46,securityZ,1.89,2.89,2.12)
   bar(ink,lane+s*2.37,1.38,securityZ+1.06,1.55,1.12,.07)
   const machine=lane+s*2.37
   for(let j=-5;j<=5;j++)bar(0x263546,machine+.12*j,1.486,securityZ+1.1,.112,1.135,.059)
   for(const q of both){
     bar(white,machine+.844*q,1.445,securityZ+1.089,.136,2.66,.086)
     bar(steel,machine+.716*q,.872,securityZ,.048,.181,4.61)
     bar(steel,machine+.634*q,.391,securityZ+1.976,.087,.801,.087)
   }
   for(let j=0;j<7;j++)bar(ink,machine,2.463+j*.046,securityZ+1.111,1.049,.024,.033)
   for(let j=-11;j<=11;j++)m.rod(steel,[machine-.71,.791,securityZ+j*.198],[machine+.71,.791,securityZ+j*.198],.075,.075,6,false)
   bar(0x273742,machine,.765,securityZ,1.59,.113,4.56)
   block(lane+s*2.37,1.43,securityZ,1.94,2.86,2.14)
   block(lane+s*2.37,.42,securityZ,1.61,.84,4.61)
 }
 bar(slate,lane,2.938,securityZ,2.62,.289,1.12)
 card(lane,3.72,securityZ+.61,5.3,1.085,'↑ 安全检查','SECURITY   /   DEPARTURES')
 for(const q of both)bar(ink,lane+q*2,(H+4.22)/2,securityZ+.56,.046,H-4.22,.046)
 const shutter=new Stonework()
 shutter.box(0x316679,0,.687,0,2,.992,.099)
 shutter.box(0xffb846,0,1.222,0,2,.098,.133)
 const door=shutter.finish(root,new T.MeshBasicMaterial({vertexColors:true}),'Terminal · security barrier',false)
 door.position.set(lane,0,securityZ)
 // Passenger lounge, rows with shell backs and brushed metal arms.
 for(const s of both){
   for(let x=7.45;x<W-6.4;x+=6.65){
     const u=lane+s*x
     if(abs(u)>W-3.5)continue
     for(let row=0;row<3;row++){
       const v=-3.91-row*3.58
       bar(steel,u,.348,v,4.66,.089,.346)
       for(const end of both)bar(ink,u+end*2,.178,v,.124,.377,.577)
       for(let j=-2;j<=2;j++){
         const p=u+j*.897
         // Bent shell with a rolled front edge and swept back. The two
         // triangulated end caps follow the seat and back independently.
         const profile=[[.385,.407],[.397,.492],[.309,.548],[-.161,.51],[-.222,.575],[-.362,1.218],[-.424,1.25],[-.48,1.182],[-.326,.427],[-.236,.388]]
         const point=(i,d)=>[p+d*.381,profile[i][1],v+profile[i][0]]
         const finish=s>0?blue:design.seat
         for(let i=0;i<profile.length;i++){
           const n=(i+1)%profile.length
           m.face(i>=7?ink:finish,point(i,-1),point(i,1),point(n,1),point(n,-1))
         }
         for(const end of both)for(const [a,b,c] of [[9,0,1],[9,1,2],[9,2,3],[9,3,8],[8,3,4],[8,4,5],[8,5,6],[8,6,7]])m.face(slate,point(a,end),point(b,end),point(c,end))
         bar(ink,p+.408,.766,v-.039,.05,.054,.444)
         m.rod(steel,[p+.408,.375,v-.147],[p+.408,.75,v+.059],.023,.023,5,false)
       }
       block(u,.684,v,4.68,1.366,.861)
     }
     luggage(u+.89,.046,-7.87,~~x)
   }
   for(const v of [counterZ,-8.8]){
     for(let i=0;i<3;i++)table(s*(W-3.8),v+i*3.18)
   }
   for(let j=0;j<3;j++)plant(lane+s*(4.8+j*8),-D+2.59,.53)
 }
 desk(lane-2.35,gateZ,'登机口')
 // Place the flight display at standing eye level beside the scanner, so
 // the overhead game navigation never covers the active boarding details.
 const displayX=lane+4.42
 bar(slate,displayX,1.24,gateZ-.45,.18,2.48,.21)
 bar(ink,displayX,2.46,gateZ-.375,4.75,1.58,.17)
 bar(steel,displayX,.08,gateZ-.43,1.1,.16,.64)
 block(displayX,1.58,gateZ-.44,4.75,3.18,.52)
 signs.push(information(root,painted,canvas,displayX,2.46,gateZ-.27,4.61,1.47))
 for(const q of both){
   const u=lane+q*1.248
   bar(ink,u,.59,gateZ,.489,1.191,1.63)
   bar(steel,u,.621,gateZ+.817,.479,1.08,.059)
   bar(blue,u,.899,gateZ+.871,.374,.407,.064)
   glow.front(mint,u,.89,gateZ+.91,.201,.052)
   m.rod(steel,[u,1.208,gateZ+.46],[u,1.3,gateZ+.41],.134,.125,10)
   bar(ink,u,1.33,gateZ+.406,.312,.058,.334)
   glow.box(ice,u,1.362,gateZ+.404,.291,.012,.277)
   glow.box(mint,u,1.19,gateZ,.28,.04,1.32)
   block(u,.612,gateZ,.492,1.224,1.62)
 }
 // The gate looks directly onto the active airfield. Structural glass,
 // a reveal at the slab and tension mullions share the concourse grid.
 const panes=new Stonework(),count=Math.ceil(W*2/3.8),pitch=W*2/count
 for(let i=0;i<count;i++){
   const x=-W+pitch*(i+.5)
   panes.front(0x94cce2,x,H*.5,-D+.092,pitch,H)
   bar(steel,x-pitch*.5,H*.5,-D+.161,.08,H,.212)
   for(const y of [.72,3.61,6.5]){
     bar(slate,x,y,-D+.21,pitch,.069,.141)
     bar(white,x-pitch*.5,y,-D+.286,.213,.241,.09)
   }
 }
 const windows=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.089,side:T.DoubleSide,depthWrite:false})
 panes.finish(root,windows,'Terminal · curtain wall',false)
 bar(slate,0,.273,-D+.17,W*2,.546,.351)
 bar(steel,0,.554,-D+.2,W*2,.072,.44)
 return {lane,securityZ,gateZ,deskX:clerks[0],clerks,door,signs,windows,design}
}
