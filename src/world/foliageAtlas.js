// Small botanical atlas, generated once in linear colour space. Stems grow
// upward in local UVs. Its pixels, including cutouts, are shared by both GPUs.
import * as T from 'three'
import {seedRandom,tau} from '../model.js'
const {cos,sin,sqrt,abs,max,min}=Math
let atlas
export function foliageAtlas(){
 if(atlas)return atlas
 const n=1024,rgba=new Uint8Array(n*n*4),r=seedRandom(39134)
 for(let tile=0;tile<16;tile++){
   const ox=(tile%4)*256,oy=(tile>>2)*256
   function pixel(x,y,c,f=1){
     if(x<2||x>=254||y<2||y>=254)return
     const k=((oy+y)*n+ox+x)*4
     rgba[k]=min(255,c[0]*f);rgba[k+1]=min(255,c[1]*f);rgba[k+2]=min(255,c[2]*f);rgba[k+3]=255
   }
   // Draw tapered leaf shapes, dark on one side of the vein. Branches
   // have a taper only along their last few pixels.
   function stroke(x,y,X,Y,w,c,shine=1,branch=false){
     const dx=X-x,dy=Y-y,d=sqrt(dx*dx+dy*dy)+.001
     const steps=Math.ceil(d*1.35)
     for(let i=0;i<=steps;i++){
       const u=i/steps,a=x+dx*u,b=y+dy*u
       const radius=branch?.43+w*(1-.75*u):.38+w*sqrt(max(0,4*u*(1-u)))*(1.25-.55*u)
       for(let t=-radius;t<radius;t+=.72){
         pixel(Math.round(a-t*dy/d),Math.round(b+t*dx/d),c,
           shine*(.72+.33*u)*(abs(t)<.7?1.14:t<0?.79:1))
       }
     }
   }
   const stem=[119,83,47],pine=[151,181,112],sage=[128,165,84],young=[202,221,101],olive=[128,170,98],dry=[241,207,116]
   function spray(x,y,X,Y,scale,c,count=15){
     const a=Math.atan2(Y-y,X-x)
     stroke(x,y,X,Y,scale*1.54,stem,1,true)
     for(let j=0;j<count;j++){
       const u=.15+.85*j/count,b=a+(j%2?1:-1)*(.42+r()*.71),l=scale*(10+r()*14)*(1.29-u*.66)
       const p=x+(X-x)*u,q=y+(Y-y)*u
       stroke(p,q,p+l*cos(b),q+l*sin(b),scale*(2.3+r()*1.78),c,.47+.38*r()+u*.43)
     }
   }
   function flower(x,y,size,palette,n=7){
     for(let i=0;i<n;i++){
       const a=i*tau/n+.23*r(),s=size*(.74+.38*r())
       stroke(x,y,x+cos(a)*s,y+sin(a)*s,s*(n>6?.27:.45),palette,.71+.6*r())
     }
     stroke(x-size*.18,y,x+size*.18,y+.4,size*.16,[255,219,89],1.11)
   }
   if(tile===0||tile===11||tile===15){
     // Solid cells for bark, waxy agave and twigs.
     for(let x=2;x<254;x++)for(let y=2;y<254;y++){
       const t=x/255,vein=sin(x*.37+.81*sin(y*.051)+.15*cos(y*.31))
       const scar=sin((y+.91*sin(x*.072)+.34*cos(x*.16))*tau/32)
       const notch=sin(.119*x+.57*cos(y*.09)+.015*y)
       const base=tile===0?.75+.092*vein+.094*notch+.12*scar-.174*(scar<-.81)+.145*r():
          tile===11?.68+.15*abs(2*t-1)+.22*(abs(t-.5)<.018||t<.029||t>.971)+.043*vein+.062*r():.93
       pixel(x,y,[255,255,255],base)
     }
   }else if(tile===10){
     // A pinnate palm frond with paired, individually separated leaflets.
     stroke(128,6,128,248,3.1,dry,.83,true)
     for(let i=0;i<66;i++){
       const u=i/66,s=i%2?-1:1,w=(74+r()*42)*sqrt(4*u*(1-u))*(i%9===4?.64:1),y=10+u*230
       stroke(128,y,128+s*w,min(247,y+19+31*r()),2.45+1.35*r(),i%4?pine:young,.87+.37*r())
     }
   }else if(tile===6){
     // A soft grass tuft with a scattering of pale oat seed heads.
     for(let j=0;j<88;j++){
       const x=127+(r()-.5)*126,dx=(x-127)*.81+(r()-.5)*72
       const h=59+174*r()*(1-abs(dx)*.004),t=r()*.32+.44
       const color=j%8===0?dry:j%3?olive:young
       const u=x+dx*.25
       stroke(x,3,u,t*h,1.52+2.2*r(),color,.29+.5*r(),true)
       stroke(u,t*h,x+dx,h,1.1+1.6*r(),color,.61+.42*r(),true)
       if(j%8===0)for(let i=0;i<8;i++){
         const p=x+dx+i*dx*.021,q=h+i*2.5
         stroke(p,q,p+(i%2?-1:1)*3,q+6,1.2,dry,.99)
       }
     }
   }else if(tile===14){
     // Warm flaky plates separated by wandering vertical furrows. A single
     // atlas cell wraps around the trunk. The branches carry their own UVs.
     for(let y=2;y<254;y++)for(let x=2;x<254;x++){
       const ridge=x+2.74*sin(.053*y+.27*x)+1.56*sin(.27*y+.19*x)
       const rough=.067*sin(.46*x+.23*cos(1.16*y))+.092*(r()-.5)
       const split=cos(.355*ridge+.51*sin(x*.11))
       const crack=split>.81?.32:split>.62?.17:0
       const notch=sin(y*.196+.29*x+.91*sin(x*.44))>.9?.11:0
       // Broken raised lips catch light next to each vertical furrow.
       const lip=split>.4&&split<.65&&sin(.355*ridge)>.05?.16:0
       const grain=.047*sin(2.8*ridge+.4*sin(.15*y))+.033*cos(.76*ridge+.08*y)
       const lum=.81+.061*sin(.19*x+y*.07)+rough-crack-notch+lip+grain
       pixel(x,y,[243,232,210],lum)
     }
   }else if(tile===8||tile===9){
     // Bark-free needle masses mapped onto the individual 3D lobes of each
     // tree. No cell contains a complete tree, a trunk cutout or a billboard.
     const cypress=tile===9
     // A shaded, continuous inner mass prevents the sky gleaming through
     // the central trunk at oblique angles or after mip filtering.
     if(cypress)for(let y=24;y<232;y++)for(let x=29;x<227;x++){
       const d=((x-128)/94)**2+((y-128)/104)**2
       if(d<.91+.08*cos(x*.25)+.06*sin(y*.11))pixel(x,y,[115,148,89],.76+.071*cos(x*.29+y*.24))
     }
     // A dense core and increasingly porous fringe break the outline up into
     // separate clusters of needles even in the sky-facing faces of the mesh.
     for(let j=0;j<534;j++){
       const b=r()*tau,d=(r()**.67)*106*(1+.093*sin(b*7)+.071*sin(b*11))
       const x=128+d*cos(b),y=128+d*sin(b),a=cypress?1.42+.8*(r()-.5):b+.94*(r()-.5)
       const len=8+14*r(),local=.81+.26*sin(x*.12+.04*y)+.21*sin(y*.117)
       for(let q=-3;q<=3;q++){
         const h=a+q*.23+.16*r(),reach=len*(.62+.29*r())
         stroke(x,y,x+cos(h)*reach,y+sin(h)*reach,.79+.65*r(),cypress?[136,174,118]:[176,194,129],(cypress?.35+.53*local:local)*(1+.33*r()))
       }
     }
   }else if(tile===2||tile===3){
     for(let i=0;i<18;i++){
       const side=i%2?-1:1,u=r(),y=79+140*u
       const x=128+side*(12+86*r())*(tile===2?1:1-.48*u)
       stroke(128,9,x,y,2.11,stem,.73,true)
       for(let j=0;j<13;j++){
         const t=.49+j*.038,a=Math.atan2(y-9,x-128)+(j%2?1:-1)*(.6+r()*.57)
         const p=128+(x-128)*t,q=9+(y-9)*t,d=9+24*r()
         stroke(p,q,p+cos(a)*d,q+sin(a)*d,1.14,pine,.65,true)
         for(let k=0;k<19;k++){
           const b=a+(k%2?1:-1)*(.25+.78*r()),l=7+r()*13
           const m=p+cos(a)*d*k/19,n=q+sin(a)*d*k/19
           stroke(m,n,m+cos(b)*l,n+sin(b)*l,.42+.67*r(),k%3?pine:young,.55+.45*r()+.47*u)
         }
       }
     }
   }else{
     const blooming=tile===4||tile===5||tile===12||tile===13
     const dye=tile===4?[255,29,64]:tile===5?[255,194,25]:tile===12?[255,81,41]:[255,222,174]
     for(let j=0;j<24;j++){
       const x=35+r()*184,y=109+93*r()
       stroke(128,4,x,y,1.47,stem,.72,true)
       for(let k=0;k<6;k++){
         const t=.26+.135*k,p=128+t*(x-128),q=4+t*(y-4)
         spray(p,q,p+(k%2?1:-1)*(16+22*r()),q+19+25*r(),.76+.51*r(),tile===7?sage:k%3?olive:pine)
       }
       if(blooming&&j%2===0)for(let i=0;i<5;i++){
         flower(x+(r()-.5)*31,y+12+24*r(),3.8+r()*8,dye,tile===5?9:5)
       }
     }
   }
 }
 // Leaf-toned padding keeps translucent mip edges from averaging to black
 // when an entire tree becomes only a few screen pixels tall.
 for(let i=0;i<rgba.length;i+=4)if(!rgba[i+3]){
   rgba[i]=87;rgba[i+1]=119;rgba[i+2]=51
 }
 const texture=new T.DataTexture(rgba,n,n)
 texture.generateMipmaps=true;texture.minFilter=T.LinearMipmapLinearFilter
 texture.magFilter=T.LinearFilter;texture.anisotropy=4;texture.needsUpdate=true
 return atlas=texture
}
