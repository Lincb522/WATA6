import * as T from 'three'
import {cityIndex} from './metropolisLandmarks.js'
const districts=[
 '南风咖啡 渔人街市 海盐烘焙 白帆书房', '胡同茶社 京味食铺 前门糕点 北城书局',
 '外滩咖啡 石库门里 梧桐西点 海派书房','早茶点心 西关食街 花城饼家 南越书社',
 '锦里茶坊 蜀味小馆 芙蓉酥铺 少城书屋','湾区咖啡 蛇口市集 南山烘焙 鹏城书店',
 '雪域甜茶 藏香手作 青稞小铺 日光书屋','山城茶馆 锅底铺子 两江麻花 江北书店',
 '长安茶坊 秦味面庄 曲江糕点 雁塔书院','江城茶座 汉口早点 黄鹤点心 楚天书店',
 '香浓奶茶 绿洲市集 热馕作坊 天山书屋','滇池咖啡 鲜花市集 鲜花饼铺 春城书屋',
 '龙井茶舍 湖滨食集 桂花糕坊 钱塘书局','江畔咖啡 中央商店 麦香列巴 北国书局',
 '海风咖啡 港湾市集 麦芽面包 岛城书屋','麦田茶坊 金穗食集 麦香饼屋 田园书房',
 '河湾咖啡 水岸街市 河畔糕点 河心书社','雨林咖啡 绿野鲜果 花谷面包 林中书屋',
 '桥头茶馆 河谷市集 双桥西点 桥下书店','云杉茶坊 山林特产 松果烘焙 林川书屋',
 '山口热饮 雪线补给 高原烘焙 雪峰书屋'
]
import {seedRandom} from '../model.js'

// These are paired albedo / illuminated atlases, not day and night meshes.
// Vertical repeat keeps storey height constant through office tower setbacks.
export function cityAtlas(site,mobile){
 const variant=cityIndex(site),tibetan=variant===6
 const small=mobile?.5:1,r=seedRandom(203+variant*229)
 function paint(w,h,draw,smallest=small){
   if(typeof document==='undefined')return null
   const c=document.createElement('canvas')
   c.width=w*smallest;c.height=h*smallest
   const g=c.getContext('2d')
   if(!g)return null
   g.scale(smallest,smallest)
   const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
   function text(x,y,s,size,color,width=240){
     g.textBaseline='middle';g.textAlign='center'
     g.font='bold '+size+'px system-ui,sans-serif';g.fillStyle=color;g.fillText(s,x,y,width)
   }
   draw(g,rect,text)
   const map=new T.CanvasTexture(c)
   map.anisotropy=mobile?2:8;map.colorSpace=T.SRGBColorSpace;map.wrapT=T.RepeatWrapping
   return map
 }
 function towers(lit){
   const rng=seedRandom(402)
   return paint(2048,1024,(g,rect)=>{
     for(let i=0;i<8;i++){
       const x=i*256
       const glass=['#7da9c6','#50748c','#acd4da','#84a1b9','#96a9b6','#698998','#91b1bb','#5682a7'][i]
       const wall=tibetan&&i>=4?['#fdf4dc','#e6decd','#eee3d0','#fcf9ed'][i-4]:['#254555','#364454','#417084','#8091a3','#e4decf','#e9c697','#c08466','#f6f0da'][i]
       rect(x,0,256,1024,lit?'black':wall)
       for(let j=0;j<32;j++){
         const y=j*32,office=i<4,hotel=i===7
         for(let k=0;k<8;k++){
           const u=x+32*k,p=office?1:hotel?3:5,a=office?(i===1?7:2):6
           const open=rng(),fill=rng(),blinds=rng(),reflection=rng(),beam=rng()
           if(tibetan&&i>=4){
             if(lit){
               if(open<.27)rect(u+11,y+8,10,15,'#fcd291')
             }else{
               rect(u+8,y+6,16,20,'#322522');rect(u+5,y+5,22,3,'#51231d')
               rect(u+10,y+10,12,13,'#23303c');rect(u+15,y+9,1.5,14,'#c29c60')
               rect(u+9,y+13,14,1.15,'#ddcba4')
             }
             continue
           }
           if(lit){
             if(open<(office?.54:.33)){
               rect(u+p,y+a,32-p*2,30-a,['#ffeecc','#a6d6fc','#ffb572','#ffe8b0','#c2e1ff'][Math.floor(fill*5)])
               rect(u+p,y+a,32-p*2,4+blinds*15,'#171a307f')
               rect(u+p,y+24,32-p*2,6,'#231b36aa')
               rect(u+15,y+a,1.5,30-a,'#182034')
             }
             continue
           }
           rect(u+p,y+a,32-p*2,30-a,glass)
           const band=2+Math.sin(k*.63+i*7+.24*j)*.47+Math.sin(.57*j-k*.07)*.5
           rect(u+p,y+a,32-p*2,30-a,'rgba(10,25,42,'+((band-1)*.24+reflection*.2)+')')
           rect(u+p,y+a,32-p*2,4+16*blinds,blinds>.7?'#eef2ea44':'#32445d45')
           rect(u+15,y+a,1.5,30-a,office?'#14243580':'#d4cfc5')
           rect(u+p,y+a,32-p*2,2,'#05142580')
           rect(u+p,y+a,2,30-a,'#e5f6ff65')
           if(office){
             if(i===3)rect(u,y,3,32,'#ecf9ff')
             if(i===1)rect(u,y+1,32,2,'#b8ccdb')
             if(beam<.2)rect(u+6,y+a+4,18,1.5,'#ffffff82')
           }else if(i===6||i===7){
             rect(u+1,y+21,30,10,'#283436a0')
             for(let t=3;t<31;t+=4)rect(u+t,y+21,1,9,'#dfe7ed')
             rect(u+1,y+20,30,1.6,'#eff5ed')
             rect(u,y+29,32,3,'#d8c4a9')
             rect(u,y,32,2,'#56402c88')
           }
         }
       }
     }
   })
 }
 const roads=paint(2048,1024,(g,rect,text)=>{
   rect(0,0,2048,1024,'#525760')
   for(let k=0;k<2;k++){
     const width=k?18:14
     g.save();g.translate(0,k*512+256);g.scale(20.48,512/width)
     const box=(x,y,w,h,c)=>rect(x+50,y,w,h,c)
     for(const s of [-1,1]){
       for(const lane of k?[2.25,6.75]:[3.45]){
         for(const d of [-.94,.94])for(let j=0;j<4;j++){
           box(-50,s*lane+d-.29-j*.076,100,.58+j*.152,'#09122109')
         }
       }
       const white='#ecebe0'
       box(-35,.11*s-.074,70,.148,'#ffcc4a')
       box(-40,s*(width/2-.56)-.09,80,.18,white)
       for(let j=0;j<5;j++)box(-50,s*(width/2-.45)-.13*j,100,.45,'#09111f17')
       if(k)for(let i=-30;i<=30;i+=6)box(i-1.5,s*4.5-.075,3,.15,white)
       for(let t=0;t<width-1;t++)box(38*s-1.99,t-width/2+1,3.98,.59,white)
       box(34.8*s-.185,s>0?.18:.18-width/2,.37,width/2-.36,white)
       g.save();g.translate(50+s*26,0);if(s<0)g.rotate(Math.PI)
       for(const c of k?[2.25,6.75]:[3.45]){
         rect(-2.6,c-.14,3.8,.28,white)
         g.beginPath();g.moveTo(.38,c-.61);g.lineTo(2.6,c);g.lineTo(.38,c+.61);g.lineTo(.75,c);g.fill()
       }
       g.restore()
     }
     g.restore()
   }
   const img=g.getImageData(0,0,g.canvas.width,g.canvas.height),a=img.data
   for(let i=0;i<a.length;i+=4){
     const v=(r()+r()-1)*19
     a[i]+=v;a[i+1]+=v;a[i+2]+=v
   }
   g.putImageData(img,0,0)
 })
 const signs=paint(2048,1024,(g,rect,text)=>{
   const shops=districts[variant].split(' ').concat(tibetan?['唐卡画室','酥油茶馆','高原邮局','雪山客栈']:['云星数码','西柚茶社','市民银行',site.name+'旅舍'])
   const words=tibetan?['MILK TEA','INCENSE','BARLEY','BOOKS','ARTS','TEA','POST','LODGE']:['CAFE','LOCAL','BAKERY','BOOKS','DIGITAL','CITRUS','BANK','HOTEL']
   const tint=tibetan?['#72231e','#b5582c','#7e3226','#503528','#812814','#725835','#75492e','#ad5423']:['#23413b','#bb2d36','#d3953c','#376274','#273252','#50856e','#194885','#594658']
   for(let i=0;i<16;i++){
     g.save();g.translate(i%4*512,(i>>2)*256)
     if(i<8){
       rect(0,0,512,256,tint[i])
       rect(0,10,512,2,'#ffe6bd');rect(0,247,512,2,'#ffe6bd')
       text(256,106,shops[i],84,'white',448)
       text(256,192,words[i].split('').join('  '),30,'#ffdcaa',404)
       rect(124,36,262,3,'#ffe6bd85')
     }else if(i<12){
       rect(0,0,512,256,'#273745')
       const glow=g.createLinearGradient(0,0,0,256)
       glow.addColorStop(0,'#344856');glow.addColorStop(.38,'#172733');glow.addColorStop(.81,'#805341');glow.addColorStop(1,'#180e19')
       rect(0,0,512,256,glow)
       for(let k=0;k<4;k++){
         if(i===8){
           const middle=128*k+64
           rect(middle-2,0,4,60,'#211c19');rect(middle-16,56,32,14,'#202225')
           rect(middle-12,70,24,5,'#ffdf8c')
           rect(middle-56,147,112,11,'#986e55');rect(middle-4,158,8,58,'#342827')
           for(const offset of [-26,3]){rect(middle+offset,131,16,16,'#e2d9c2');rect(middle+offset+1,133,13,3,'#866545')}
         }else if(i===10){
           rect(k*128+4,131,123,11,'#88664f')
           for(let j=0;j<5;j++){
             g.beginPath();g.ellipse(128*k+17+j*22,123,10.3,8.7,0,0,Math.PI*2);g.fillStyle='#e1a963';g.fill()
           }
         }else for(let j=0;j<3;j++){
           const y=94+j*44
           rect(128*k+6,y,119,6,'#bba393')
           for(let t=0;t<8;t++){
             const h=4+r()*17
             rect(128*k+11+t*13,y-h,6+r()*6,h,tint[Math.floor(r()*8)])
           }
         }
         rect(128*k,5,8,250,'#172836')
         rect(128*k+24,36,79,4,'#fff2c9')
         rect(128*k+9,6,32,248,'#e5f3ff30')
       }
       rect(0,216,512,43,tint[i-8]);rect(0,226,512,2,'#ffddaf')
     }else{
       rect(0,0,512,256,i===15?'#187863':'#1462a1')
       g.lineWidth=5;g.strokeStyle='#eee';g.strokeRect(9,9,494,238)
       const txt=['↑  '+site.name+'中心','←   国际机场','↑   环城大道','↓   城市公园'][i-12]
       text(256,102,txt,68,'white',446)
       text(256,189,['CITY CENTER','AIRPORT','RING ROAD','CITY PARK'][i-12],32,'white',412)
     }
     g.restore()
   }
 },1)
 const trees=paint(1024,512,(g,rect)=>{
   for(let i=0;i<2;i++){
     g.save();g.translate(i*512,0);rect(247,167,18,345,'#58422d')
     for(let j=0;j<60;j++){
       const t=j*2.4,d=Math.sqrt(r())*186,x=256+Math.cos(t)*d,y=202+Math.sin(t)*d*.77
       g.beginPath();g.strokeStyle='#58422d';g.lineWidth=5;g.moveTo(256,312);g.lineTo(x,y);g.stroke()
       for(let b=0;b<106;b++){
         const u=r()*Math.PI*2,f=r()**.54*61,a=x+Math.cos(u)*f,c=y+Math.sin(u)*f*.85
         const light=28+16*r()-c*.04-(c>y?7:0)
         rect(a-6,c-5,6+9*r(),6+8*r(),'hsl('+(variant===13?(i?31:49):variant===1&&i?46:tibetan?72:variant===11&&i?280:(i?79:109))+',38%,'+light+'%)')
       }
     }
     g.restore()
   }
 })
 const pavement=paint(1024,1024,(g,rect)=>{
   rect(0,0,1024,1024,'#908f88')
   for(let y=0;y<64;y++)for(let x=0;x<64;x++){
     const c=184+r()*15
     rect(x*16,y*16,15.3,15.3,'rgb('+c+','+(c-.4)+','+(c-7)+')')
     rect(x*16,y*16,15.3,.89,'#fff3')
   }
   for(let i=0;i<33000;i++)rect(r()*1024,r()*1024,.86+r()*3,.83,'#47464545')
   const edge=g.createRadialGradient(512,512,246,512,512,651)
   edge.addColorStop(0,'#15172877');edge.addColorStop(.7,'#18203430');edge.addColorStop(1,'#1c203200')
   rect(0,0,1024,1024,edge)
 })
 const soft=paint(128,128,(g,rect)=>{
   const gradient=g.createRadialGradient(64,64,3,64,64,63)
   gradient.addColorStop(0,'#fff');gradient.addColorStop(.21,'#fffd')
   gradient.addColorStop(.62,'#fff5');gradient.addColorStop(1,'#fff0')
   rect(0,0,128,128,gradient)
 })
 return {facade:towers(false),light:towers(true),roads,signs,trees,pavement,soft}
}
