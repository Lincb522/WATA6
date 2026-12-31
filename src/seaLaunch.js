// Additional craft share the same workshop, luminous finishes and control frame as the first fleet.
export const launches={
  trawler:   {name:'丰港',seat:[2.411,3.17,0,0.644],size:[12.6,4.96,4.08]},
  lifeboat:  {name:'海星',seat:[0.378,1.118,0,0.761],size:[6.92,2.74,2.68]},
  ferry:     {name:'双湾',seat:[4.271,3.99,0,0.612],size:[17.4,4.83,5.18]},
  paddle:    {name:'红雀',seat:[3.212,3.497,0,0.642],size:[14.84,5.56,5.41]},
  clipper:   {name:'南十字',seat:[-6.39,1.926,0,0.726],size:[19.42,11.81,4.07]},
  hover:     {name:'飞鲨',seat:[1.342,1.932,0,0.694],size:[8.965,3.381,4.801]},
  kayak:     {name:'萤火',seat:[-0.283,0.303,0,0.681],size:[4.795,1.071,.959]},
  trimaran:  {name:'风刃',seat:[-0.967,0.861,0,0.697],size:[9.395,2.136,4.21]},
  cargo:     {name:'海运星',seat:[-7.463,4.894,0,0.583],size:[26.44,6.716,5.731]},
  icebreaker:{name:'极昼',seat:[2.356,3.97,0,0.641],size:[18.31,6.512,4.62]}
}

export function buildLaunch(id,kit){
  const {group,part,block,ball,rod,pole,cable,patch,quad,prism,disk,hoop,slab,use,
    move,cycle,hull,keel,fairing,helm,rail,rim,fittings,flag,house,radar,lifeRing,
    funnel,mast,black,rubber,iron,steel,chrome,chalk,ivory,clay,teak,oak,gold,navy,
    ocean,blue,cyan,red,amber,lime,ice,grey,fog,slate,deckGrey,COAT,M,D,G,W,L,S,tint}=kit
  const {PI,sin,cos,abs,pow}=Math,tau=PI*2,sides=[-1,1],orange=0xff6113
  function postLights(x,y,z,h){
    pole(iron,x,y,z,h,.041,.023)
    rod(chrome,[x,y+h*.749,z-.521],[x,y+h*.749,z+.521],.022)
    for(const s of sides)ball(s>0?lime:red,x,y+h*.75,z+.513*s,.043,.041,.044,L)
    ball(ice,x,y+h,z,.041,.068,.041,L)
    flag(x,y+h-.057,z,.641)
  }
  function torpedo(x,y,z,l,r,c=chalk){
    rod(c,[x-l*.5,y,z],[x+l*.5,y,z],r,r,COAT,15)
    for(const s of sides){
      ball(c,x+s*l*.5,y,z,.68*r,r,r)
      rod(iron,[x+l*.329*s,y,z],[x+l*.376*s,y,z],r+.014,r+.014,D,16)
    }
  }
  function ribs(x,y,z,n,w,h,c=black){
    for(let j=0;j<n;j++)block(c,x+(j-(n-1)/2)*w,y,z,w*.51,h,.024,D,-.134)
  }
  function wheelhouse(x,y,l,w,c){
    slab(c,x,y+.432,0,l,.898,w,.329)
    house(x,y+.875,0,l*.928,.839,w*1.012,ivory,{slope:-.069,bay:.41})
    slab(c,x,y+1.734,0,l+.263,.11,w+.445,.282,COAT,deckGrey)
    for(const s of sides){
      const z=(w*.5+.159)*s,q=l*.482
      rail([[x-q,y+1.786,z],[x,y+1.786,z],[x+q,y+1.786,z],[x+q+.115,y+1.786,z*.74],[x+q+.115,y+1.786,0]],.277)
      ribs(x-.168*l,y+.491,z-.156*s,7,.122,.329)
      lifeRing(x+.228*l,y+.47,z-.146*s)
    }
    helm('modern',y+1.789)
  }
  function trawler(){
    const at=hull([[-6.29,.952,1.329],[-5.713,.947,1.858],[-3.684,.92,1.989],[-1.051,.911,1.991],
      [1.302,.954,1.943],[3.86,1.119,1.724],[5.63,1.482,1.037],[6.29,1.707,.034]],
      keel(0x04736c,amber),0x875531,{planks:.167,trim:iron,stem:.726})
    rim(at,-6.19,6.232,18,.363)
    fittings(at,[-5.836,-3.711,-.39,4.21,5.358])
    wheelhouse(2.194,.986,3.679,2.93,0xe89433)
    radar(.765,3.182,0,.986)
    pole(steel,.765,2.778,0,.467,.044)
    postLights(.605,2.801,-1.076,2.102)
    for(const s of sides){
      const z=1.821*s
      for(let j=0;j<5;j++){
        const x=-5.207+1.237*j
        const u=s*at(x).z
        cable(ivory,[[x-.116,1.286,u*.939],[x,.695,u+.106*s],[x+.116,1.286,u*.939]],.018,D)
        ball(j%2?amber:ivory,x,.581,u+s*.119,.122,.251,.122)
        ball(iron,x,.793,u+s*.119,.072,.057,.071,M)
      }
      torpedo(1.264,2.054,z*.837,1.284,.136)
      // A-frame and spreader doors, with running stays through guide sheaves.
      rod(0xf0b443,[-4.987,.955,z*.815],[-4.482,4.393,z*.628],.123,.084,COAT)
      rod(0xf0b443,[-2.76,.923,z*.827],[-4.482,4.393,z*.628],.091,.073,COAT)
      rod(steel,[-4.44,4.359,z*.616],[.638,2.701,z*.823],.017)
      rod(iron,[-4.643,3.732,z*.693],[-6.003,1.069,z*.852],.028)
      rod(black,[-4.453,4.32,z*.491],[-4.453,4.32,z*.623],.16,.16,D,18)
      for(const x of [-2.77,-2.071,-1.373,-.67]){
        slab(s<0?0x3986ac:0x319384,x,1.142,1.126*s,.637,.398,.602,.062,D)
        slab(ivory,x,1.338,1.126*s,.661,.061,.629,.062,COAT,navy)
        for(let i=0;i<4;i++)block(iron,x-.194+.127*i,1.181,s*1.437,.074,.062,.016,D)
      }
      for(let i=0;i<4;i++){
        const x=-4.797+i*.203
        ball(i%2?red:ivory,x,2.635-.049*i,s*1.496,.098,.094,.098)
      }
      rod(steel,[-4.915,2.691,s*1.495],[-3.916,2.401,s*1.493],.016)
    }
    rod(amber,[-4.479,4.406,-1.506],[-4.479,4.406,1.506],.091,.089,COAT)
    for(const s of sides)ball(ice,-4.479,4.505,s*1.442,.09,.071,.078,L)
    slab(iron,-1.037,.983,0,1.315,.118,1.093,.072,M)
    for(const z of [-.482,.482])rod(iron,[-1.092,1.05,z],[-1.092,1.386,z],.121)
    rod(steel,[-1.092,1.386,-.604],[-1.092,1.386,.604],.344,.344,M,22)
    for(let i=0;i<16;i++)hoop(0x523e32,-1.093,1.386,-.401+i*.053,.341,.03,'z',D,14)
    rod(iron,[-1.092,1.743,0],[-4.477,4.424,0],.024)
    pole(steel,-.051,.931,-.529,2.117,.13,.101)
    pole(black,-.051,3.033,-.529,.354,.125)
    // The cod end travels over the sorting deck. Crossed meshes retain a
    // see-through outline, without requiring another transparent material.
    const wire=part(group,'Trawl cable',-4.471,4.411,0)
    use(wire)
    pole(steel,0,-1,0,1,.026)
    const bag=part(group,'Cod end',-4.471,1.93,0)
    use(bag)
    const mesh=(u,v)=>{
      const r=.035+.563*pow(sin(PI*v),.748)*(.625+.746*v)
      return [cos(tau*u)*r,-1.424*v,sin(tau*u)*r]
    }
    for(const sign of sides)for(let j=0;j<12;j++)
      cable(0x60735d,Array.from({length:14},(_,i)=>mesh(j/12+i/13*.259*sign,i/13)),.011,D)
    for(const v of [.072,.452,.903])cable(ivory,Array.from({length:20},(_,i)=>mesh(i/19,v)),.02,D)
    for(let i=0;i<15;i++){
      const a=i*2.41,r=.344*sin(i*4.59)
      const x=r*cos(a),z=r*sin(a),y=-.708-i*.031
      ball(i%2?0x84b4b8:0x9daabb,x,y,z,.237,.092,.124,M,.231*sin(i))
      ball(0x467689,x-.223,y,z,.083,.072,.041)
      ball(black,x+.166,y+.036,z+.079,.017,.018,.015,G)
    }
    use()
    move(({action,t,steer})=>{
      const h=1.945+1.377*action
      wire.scale.y=4.411-h
      wire.rotation.z=bag.rotation.z=.059*sin(t*1.84)+steer*.108
      bag.position.set(-4.471+sin(wire.rotation.z)*wire.scale.y,4.411-cos(wire.rotation.z)*wire.scale.y,0)
      bag.rotation.y=.41*sin(t*1.52)
    })
  }

  function lifeboat(){
    const at=hull([[-3.114,.634,.836],[-2.544,.623,1.062],[-1.27,.641,1.083],[.451,.666,1.091],
      [1.876,.732,.987],[2.934,.893,.566],[3.313,1.04,.024]],
      [[0,1,iron],[.24,1.018,orange],[.573,.991,orange],[.724,.978,ivory],[.82,.929,navy],
       [1.24,.742,navy],[1.62,.007]],deckGrey,{stem:.427})
    for(const s of sides){
      // Braided life line and lashing patches on the inflated collar.
      const pts=[[-3.187,.686,.891],[-2.811,.711,1.072],[-1.316,.738,1.112],[.646,.768,1.099],
        [1.851,.826,.972],[2.795,.962,.643],[3.203,1.055,.313],[3.287,1.089,.021]]
        .map(([x,y,z])=>[x,y,z*s])
      for(let i=1;i<pts.length;i++){
        const a=pts[i-1],b=pts[i]
        rod(orange,a,b,.228,.228,D,18)
        ball(orange,...b,.226,.226,.226,D)
        const p=a.map((v,k)=>v*.75+b[k]*.25)
        const q=a.map((v,k)=>v*.644+b[k]*.356)
        rod(black,p,q,.238,.238,D,18)
        const stripX=(a[0]+b[0])*.5
        cable(chalk,[[a[0],a[1]+.17,a[2]+s*.17],[stripX,(a[1]+b[1])*.5+.082,(a[2]+b[2])*.5+s*.223],
          [b[0],b[1]+.168,b[2]+s*.17]],.019,D,7)
      }
      for(let j=0;j<6;j++){
        const x=-2.48+j*.702
        block(black,x,.656,s*.748,.538,.038,.369,D)
      }
      // Twin outboards on separate steering pivots.
      const motor=part(group,'Outboard',-3.034,.666,.493*s)
      use(motor)
      slab(black,-.171,.112,0,.476,.602,.462,.105)
      block(steel,-.171,.144,s*.234,.391,.073,.015,M)
      block(red,-.173,.079,s*.235,.284,.025,.014)
      pole(iron,-.244,-.817,0,.745,.105,.154)
      rod(black,[-.438,-.747,0],[-.051,-.747,0],.133,.062,D)
      use()
      move(({steer,rpm,t,brake})=>{
        motor.rotation.y=-.44*steer
        motor.rotation.z=.12+.085*brake+.009*rpm*sin(t*38)
      })
      rod(steel,[-1.803,.683,.738*s],[-1.987,2.433,.692*s],.049)
      rod(steel,[-2.326,.621,.741*s],[-1.995,2.449,.743*s],.038)
      slab(orange,-.994,1.079,s*.53,.618,.722,.467,.118)
      slab(black,-.994,1.458,s*.53,.662,.137,.486,.126,D)
      torpedo(-2.333,.981,.687*s,.794,.117,ivory)
    }
    rod(iron,[-1.983,2.424,-.778],[-1.983,2.424,.778],.053)
    slab(iron,-1.986,2.502,0,.219,.112,1.42,.04,M)
    const beacon=part(group,'Rescue light',-1.987,2.61,0)
    use(beacon)
    for(const s of sides){
      block(0x3587ff,0,0,s*.447,.177,.116,.437,L)
      ball(ice,0,.032,s*.45,.087,.046,.122,L)
    }
    use()
    move(({action,t})=>{beacon.visible=!action||sin(t*26)>-.34})
    helm('modern',.671)
    slab(orange,1.422,1.092,0,.529,.897,1.218,.134)
    quad(0x5daabd,[1.637,1.529,-.627],[1.637,1.529,.627],[1.362,2.007,.583],[1.362,2.007,-.583],S)
    cable(steel,[[1.637,1.529,-.627],[1.362,2.007,-.583],[1.362,2.007,.583],[1.637,1.529,.627]],.029)
    for(const s of sides){
      block(chalk,1.424,1.181,s*.617,.373,.336,.029)
      block(red,1.424,1.181,s*.636,.26,.079,.012)
      block(red,1.424,1.181,s*.641,.079,.261,.012)
    }
    const buoy=part(group,'Throw ring')
    use(buoy);lifeRing(0,0,0,1.849);use()
    cycle(3.35,a=>{
      const q=a/3.35,t=sin(q*PI),d=t*t
      buoy.position.set(-1.819-2.244*d,1.911+1.192*sin(q*tau)**2-1.807*d,1.065+3.734*d)
      buoy.rotation.x=1.57*d
      buoy.rotation.y=2.316*sin(q*tau)
    })
  }
  function ferry(){
    const at=hull([[-8.645,1.137,2.083],[-7.413,1.177,2.424],[-5.642,1.177,2.541],
      [4.397,1.195,2.556],[6.863,1.264,2.329],[8.641,1.481,1.481]],
      [[0,1,ivory],[.133,1.011,blue],[.205,1.004,ivory],[.357,1.001,blue],[.653,.926,navy],
       [.89,.834,red],[1.32,.72,iron],[1.481,.201]],slate,{stem:.759})
    slab(steel,-.876,1.226,0,15.44,.093,4.475,.171,COAT,slate)
    for(const s of sides){
      rimEdge(s)
      for(let j=0;j<10;j++){
        const x=-7.366+j*1.404
        block(amber,x,1.28,s*.121,1.041,.012,.042,D)
        block(amber,x,1.28,s*1.797,1.041,.012,.042,D)
        const z=at(x).z*s*.922
        pole(iron,x,.71,z,.729,.093)
        rod(steel,[x,.852,z],[x,.852,z+s*.086],.1,.1,M)
      }
      // Two traffic lanes below the saloon, with small vans and hatchbacks.
      for(let j=0;j<4;j++){
        const x=-5.995+2.642*j,z=.972*s,y=1.299
        const van=(j+(s===1?1:0))%3===1
        const paint=[red,ivory,0x206978,amber,0xb9cdd7][s<0?j:j+1]
        slab(paint,x,y+.259,z,2.218,.36,1.061,.17)
        slab(black,x-.154,y+.548,z,van?1.967:1.445,van?.571:.368,.979,.142,G)
        slab(paint,x-.154,y+(van?.849:.737),z,van?1.94:1.296,.092,.977,.096)
        for(const a of sides){
          block(chrome,x-.274,y+.557,z+.507*a,.062,.394,.036,M)
          block(red,x-1.115,y+.26,z+.292*a,.011,.092,.218,L)
          for(const p of sides){
            const point=[x+p*.71,y+.164,z+a*.586]
            rod(black,[x+p*.71,y+.164,z+a*.431],point,.196,.196,D,10)
            rod(steel,point,[point[0],point[1],point[2]+.008*a],.111,.111,M)
          }
        }
      }
      for(let i=0;i<8;i++){
        const x=-5.912+1.586*i
        block(chalk,x,1.942,s*2.171,.184,1.431,.16)
        rod(steel,[x,2.166,s*2.185],[x+.445,2.52,s*2.185],.047)
        if(i%2)lifeRing(x,2.116,s*2.272,.815)
      }
    }
    function rimEdge(s){
      rail(Array.from({length:19},(_,i)=>[-8.14+i*.909,at(-8.14+i*.909).y,at(-8.14+i*.909).z*s*.94]),.331)
      rail(Array.from({length:15},(_,i)=>[-6.087+i*.876,2.637,2.347*s]),.249)
    }
    slab(chalk,.024,2.588,0,13.129,.163,4.909,.374,COAT,0xc1b19c)
    house(-1.731,2.648,0,8.117,.837,3.963,chalk,{slope:.073,roof:blue,bay:.551})
    house(4.227,2.663,0,2.816,.846,4.03,chalk,{slope:-.115,roof:blue,bay:.45})
    slab(chalk,4.231,3.543,0,3.427,.112,4.394,.33,COAT,oak)
    helm('modern',3.599)
    for(const s of sides){
      rail([[2.833,3.591,s*2.038],[4.29,3.591,2.038*s],[5.71,3.591,2.038*s],
        [5.917,3.591,1.562*s],[5.917,3.591,0]],.309)
      torpedo(-2.033,3.706,s*1.193,1.756,.151)
      torpedo(.56,3.706,s*1.193,1.756,.151)
      funnel(-4.423,3.482,s*1.079,.913,0xf54e1c)
    }
    radar(2.051,3.493,0,1.121)
    postLights(-.366,3.493,0,1.253)
    for(const s of sides){
      disk(iron,7.392,1.277,s*.832,.235,.248,M)
      disk(steel,7.392,1.489,s*.832,.251,.083,M)
    }
    const ramp=part(group,'Stern loading ramp',-8.548,1.197,0)
    use(ramp)
    block(steel,-1.056,0,0,2.121,.135,3.616,M)
    block(deckGrey,-1.067,.068,0,2.065,.023,3.401,D)
    for(let j=0;j<14;j++)block(steel,-.132-j*.144,.095,0,.039,.03,3.331,M)
    for(const s of sides){
      block(amber,-1.061,-.012,s*1.731,2.083,.259,.159)
      for(let i=0;i<5;i++)block(black,-.297-i*.349,-.012,s*1.816,.122,.267,.023,D,-.41)
      block(red,-2.035,0,s*1.821,.123,.092,.029,L)
    }
    use()
    move(({action})=>{ramp.rotation.z=-1.493+1.786*action})
  }

  function paddle(){
    const at=hull([[-7.369,.742,1.495],[-6.879,.757,1.772],[-5.315,.762,1.885],[3.239,.763,1.876],
      [5.916,.839,1.42],[7.414,1.081,.042]],keel(0xf5e8c9,red),teak,{planks:.171,stem:.375})
    rim(at,-7.29,7.379,23,.316)
    fittings(at,[-6.619,-4.009,1.993,5.34])
    slab(ivory,-.515,1.357,0,10.698,1.193,2.647,.267)
    slab(red,-.417,1.932,0,11.61,.124,3.557,.261,COAT,0xb27c49)
    house(-.675,1.989,0,8.309,.987,2.631,ivory,{slope:.037,roof:red,bay:.806})
    slab(0xffeabe,-.325,3.007,0,9.543,.174,3.387,.224,COAT,oak)
    for(const s of sides){
      for(let j=0;j<11;j++){
        const x=-5.243+.917*j,z=s*1.328
        block(teak,x,1.416,z,.486,.757,.031,D)
        block(0x2a4d5f,x,1.422,z+s*.026,.397,.649,.027,W)
        block(oak,x,1.422,z+s*.049,.037,.644,.017,D)
        block(oak,x,1.422,z+s*.049,.397,.031,.017,D)
      }
      for(const [y,count,z] of [[.797,14,1.704],[1.989,12,1.569]]){
        const q=y>.9?-4.511:-5.813
        for(let j=0;j<count;j++){
          const x=q+.793*j
          pole(0xfde8c3,x,y,s*z,.993,.027,.027,COAT,7)
          for(const sign of sides)rod(ivory,[x,y+.808,s*z],[x+sign*.191,y+.978,s*z],.022,.022,COAT,6)
          pole(red,x,y,s*z,.153,.05,.038)
        }
        rail(Array.from({length:count},(_,j)=>[q+j*.793,y,s*z]),.314,.011,3,red)
      }
      rail([[-4.814,3.091,s*1.528],[-3.014,3.091,s*1.528],[.047,3.091,s*1.528],[2.053,3.091,s*1.528],
        [4.119,3.091,s*1.528],[4.289,3.091,0]],.32,.016,2,teak)
      // Open spoked wheels, separate paddle boards and fixed paddle guards.
      const x=-1.953,z=s*2.273,y=.809
      const wheel=part(group,'Sidewheel',x,y,z)
      use(wheel)
      for(const a of sides){
        hoop(red,0,0,.317*a,1.119,.047,'z',COAT,36)
        hoop(red,0,0,.317*a,.864,.025,'z',COAT,36)
        for(let j=0;j<14;j++){
          const p=tau*j/14
          rod(red,[0,0,.321*a],[cos(p)*1.161,sin(p)*1.161,.321*a],.032,.043,COAT,6)
        }
      }
      rod(iron,[0,0,-.497],[0,0,.497],.177,.177,M,14)
      ball(gold,0,0,s*.509,.134,.13,.084,M)
      for(let j=0;j<14;j++){
        const a=tau*j/14
        block(0xab3b20,1.119*cos(a),1.119*sin(a),0,.101,.265,.771,D,a)
      }
      use()
      move(({travel,t,rpm,action,steer})=>{wheel.rotation.z=-travel*.862*(1-s*.04*steer)-.064*sin(t*4)*rpm-.265*action})
      const p=(a,b)=>[x+1.289*cos(a),y+1.289*sin(a),z+s*b]
      patch(ivory,25,1,(u,v)=>p(.281+u*2.579,(v-.5)*.947))
      for(const b of [-.467,.467])cable(red,Array.from({length:26},(_,j)=>p(.281+j*.10316,b)),.04)
      lifeRing(2.471,2.388,1.637*s,.938)
    }
    helm('classic',3.084)
    for(const s of sides){
      const x=.782,z=s*.894
      pole(iron,x,3.014,z,2.129,.246,.201)
      for(const h of [3.22,4.691,4.914,5.141])disk(gold,x,h,z,.258,.052,M)
      pole(black,x,5.193,z,.221,.239,.351,D)
      for(let j=0;j<8;j++)pole(gold,x+.301*cos(j*PI/4),5.312,z+.301*sin(j*PI/4),.213,.044,.017)
      rod(steel,[x,4.918,z],[-2.891,3.103,s*1.365],.013)
    }
    postLights(-4.087,3.117,-.176,1.926)
    for(let j=0;j<12;j++)ball(ivory,-3.924+j*.399,4.644-.139*sin(j*.286),-.857,.037,.043,.039,L)
    rod(steel,[-4.087,4.674,-.176],[-4.087,4.674,-.857],.017)
    cable(steel,[[-4.087,4.674,-.857],[-1.813,4.505,-.857],[.782,4.692,-.857]],.009,M,18)
    kit.whistle([[.782,5.41,-.894],[.782,5.41,.894]])
  }
  function clipper(){
    const at=hull([[-9.293,1.456,1.219],[-8.069,1.372,1.689],[-5.346,1.165,1.937],[-1.788,1.026,2.017],
      [3.523,1.063,1.894],[6.445,1.373,1.312],[8.396,1.912,.036]],
      [[0,1,oak],[.084,1.022,teak],[.133,1.021,gold,M],[.164,1.012,0x292533],
       [.31,1.022,ivory],[.423,1.026,0x332e37],[.617,1.012,oak],[.654,1.011,navy],[.797,.991,clay],
       [.854,.988,black],[.928,.943,clay],[1.31,.844,0x372524],[1.659,.006]],0x63391c,
      {trim:teak,planks:.157,stem:1.023})
    rim(at,-9.116,8.327,26,.27)
    fittings(at,[-8.181,-5.224,-1.551,1.531,4.327,6.277])
    slab(teak,-7.503,1.375,0,3.487,.182,2.447,.26,D,oak)
    helm('classic',1.475)
    for(const s of sides){
      const p=[[-9.179,1.764,s*1.083],[-8.611,1.764,s*1.337],[-7.816,1.764,s*1.341],[-6.553,1.734,s*1.431]]
      for(let j=1;j<p.length;j++)rod(teak,p[j-1],p[j],.041)
      for(let i=0;i<11;i++)pole(oak,-8.716+i*.211,1.417,1.309*s,.334,.027,.025)
      ball(gold,-9.093,1.792,s*1.124,.117,.109,.112,M)
      for(let i=0;i<19;i++){
        const x=-8.13+i*.741,{z,y}=at(x)
        const slope=Math.atan2(at(x-.098).z-at(x+.098).z,.196)*s
        block(teak,x,y*.684,z*s*1.023,.359,.231,.055,D,0,slope)
        block(black,x,y*.684,(z*1.023+.033)*s,.281,.164,.039,W,0,slope)
      }
      for(const x of [-3.186,1.284,3.057]){
        slab(teak,x,1.215,s*.978,1.174,.369,.533,.092,D,ivory)
        for(const j of [-1,0,1])block(oak,x+.298*j,1.409,s*.973,.042,.023,.536,D)
      }
    }
    rod(oak,[6.193,1.493,0],[9.955,2.585,0],.136,.047)
    cable(iron,[[8.017,.933,0],[8.353,1.786,0],[9.939,2.574,0]],.022)
    rod(teak,[-8.629,1.391,0],[-8.914,3.628,0],.039,.023)
    flag(-8.912,3.581,0,1.201)
    // The three courses have different foot breadths and mast rake. The
    // upper sails unbundle down from fixed yards and fill as they open.
    const rigs=[[-4.147,9.719,1.655],[-.288,11.708,2.119],[4.249,10.319,1.979]]
    for(const [i,[x,h,width]] of rigs.entries()){
      const q=h-1.6,horse=s=>1.6+s*q,center=s=>x-.227*s
      rod(teak,[x,1.039,0],[x-.227,h,0],.141,.052)
      pole(gold,x-.227,h-.041,0,.106,.087)
      flag(x-.227,h-.051,0,1.183)
      const c=horse(.623)
      disk(teak,center(.623),c,0,.458,.129,D)
      pole(iron,center(.623),c+.125,0,.221,.461,.384)
      for(let n=0;n<7;n++)disk(steel,center(.098*n+.043),horse(.098*n+.043),0,.15-.009*n,.061,M)
      for(const s of sides){
        const p1=[center(.773),horse(.773),width*.188*s]
        const lower=(a)=>[x-.928+1.236*a,at(x).y+.039,s*at(x).z*.953]
        for(let j=0;j<5;j++)rod(iron,p1,lower(j/4),.012,.018)
        for(let j=0;j<16;j++){
          const end=a=>lower(a).map((v,k)=>v+(p1[k]-v)*(.037+.044*j))
          rod(teak,end(0),end(1),.013,.013,D,5)
        }
        rod(steel,[center(.97),horse(.97),0],[x-.691,2.16,s*1.259],.011)
      }
      for(let k=0;k<3;k++){
        const v=[.464,.728,.942][k],reach=[.286,.234,.196][k]*q
        const a=width*(1-.167*k),yard=part(group,'Square rig',center(v),horse(v),0)
        use(yard)
        rod(teak,[0,0,-a*1.09],[0,0,a*1.09],.047,.052,D,10)
        for(const s of sides){
          rod(steel,[0,0,s*a*1.076],[0,.467,0],.011)
          rod(iron,[0,0,s*a*.927],[-.439,-reach-.132,s*a*.86],.013)
        }
        const cloth=part(yard,'Canvas')
        use(cloth)
        const cn=(u,v)=>{
          const p=2*u-1,bow=sin(v*PI)
          return [.083+.535*bow*(1-.596*p*p)+.175*(1-p*p)*v+.022*cos(PI*p*9)*bow,
            -.058-v*reach+.128*(1-p*p)*v,p*a*(.947+.059*v-.047*bow)]
        }
        const col=i===1&&k===1?0xf2dcc0:0xfff4d7
        patch((u,v)=>tint(col,.932+.037*cos(u*PI*18)-.18*pow(1-v,12)),34,11,cn,D)
        for(let j=0;j<10;j++)cable(j===0||j===9?oak:0xc5ac8a,Array.from({length:9},(_,n)=>cn(j/9,n/8)),j===0||j===9?.014:.006,D)
        for(const n of [0,1])cable(0xb69771,Array.from({length:17},(_,j)=>cn(j/16,n)),.015,D)
        if(k===2)patch(i===1?0xb8452c:0x24637a,19,1,(u,v)=>{
          const p=cn(u,.14+.12*v);p[0]+=.027;return p
        },D)
        use()
        move(({steer,t,action})=>{
          yard.rotation.y=-.492+.166*steer+.145*action+.017*sin(t*1.517+i)
          cloth.scale.x=1+.139*sin(2.4*t+i+k)+.226*action
          cloth.scale.y=k===2?.18+.82*action:k===1?.84+.16*action:1
        })
      }
      if(i!==2)rod(iron,[x-.217,h-.238,0],[rigs[i+1][0]-.201,rigs[i+1][1]-.411,0],.014)
    }
    for(let i=0;i<2;i++){
      const x=9.839-i*1.492,h=10.067-i*1.236
      rod(iron,[4.042,h,0],[x,2.551,0],.016)
      patch(i?0xf6dbbf:chalk,15,17,(u,v)=>{
        const ext=(1-v)*.976
        return [4.082+(x-4.082)*ext*(1-u*.64),h-(h-2.594)*ext+.587*ext*u,
          ext*(.412*sin(u*PI)+.201*u)]
      },D)
    }
  }

  function hover(){
    // Continuous black skirt with individual inflated lower fingers.
    const contour=a=>[4.013*Math.sign(cos(a))*pow(abs(cos(a)),.457),1.99*Math.sign(sin(a))*pow(abs(sin(a)),.443)]
    function edge(u,v){
      const [x,z]=contour(tau*u),p=v*PI,r=.933+.145*sin(p)
      return [x*r,-.237+.961*v,z*r]
    }
    patch((u,v)=>tint(0x28303b,.84+.091*cos(tau*u*53)+.128*v),160,13,edge,D)
    for(let i=0;i<76;i++)cable(rubber,Array.from({length:7},(_,j)=>edge(i/76,.096+j*.133)),.017,D)
    for(const v of [.564,.716,.91])cable(v>.9?amber:iron,Array.from({length:65},(_,i)=>edge(i/64,v)),.037)
    slab(amber,-.064,.723,0,7.643,.374,3.981,.941,COAT,slate)
    slab(iron,.376,.982,0,5.94,.237,3.114,.748)
    house(.537,1.053,0,5.091,.371,3.094,amber,{slope:.194,cut:.612,bay:.472})
    slab(amber,.66,1.433,0,4.898,.124,2.974,.536,COAT,deckGrey)
    helm('modern',1.501)
    for(const s of sides){
      const z=1.247*s
      // Paired duct rings, concentric tip seals and protective spokes.
      const p=(q,u,j)=>[-2.846+q,2.038+cos(u*tau)*j,z+sin(u*tau)*j]
      for(const r of [1.064,.945])
        patch(r>1?amber:iron,40,1,(u,v)=>p(v-.5,u,r))
      for(const q of [-.502,.502]){
        patch(black,40,1,(u,v)=>p(q,u,.945+.122*v),D)
        for(const r of [1.041,.948])hoop(steel,-2.846+q,2.038,z,r,.022,'x',M,40)
        for(let i=0;i<12;i++)rod(iron,p(q,0,0),p(q,i/12,.974),.011)
      }
      rod(iron,[-3.42,2.038,z],[-2.302,2.038,z],.165,.201,M,14)
      const fan=part(group,'Ducted fan',-2.859,2.038,z)
      use(fan)
      for(let j=0;j<8;j++){
        const a=tau*j/8
        block(j%2?fog:steel,0,.524*cos(a),.524*sin(a),.111,.793,.124,M,0,.378,a)
        block(orange,0,.846*cos(a),.846*sin(a),.112,.111,.129,COAT,0,.378,a)
      }
      use()
      const vane=part(group,'Thrust vanes',-3.673,2.028,z)
      use(vane)
      for(let i=-1;i<=1;i++){
        block(0x245463,0,0,i*.356,.486,1.808-.176*abs(i),.066)
        block(chrome,0,.516,i*.356,.501,.123,.077,M)
      }
      use()
      move(({travel,t,steer,rpm,action,brake})=>{
        fan.rotation.x=s*(t*7+travel*1.873+.686*sin(t*4)*rpm+action*8.4)
        vane.rotation.y=-.557*steer+s*.291*brake
      })
      rod(iron,[-3.977,1.161,s*1.508],[-2.901,1.166,z],.091)
      for(const x of [-1.862,-.681,.511,1.516,2.437])pole(steel,x,.853,s*1.666,.31,.025)
      rod(steel,[-1.873,1.158,s*1.666],[2.453,1.158,s*1.666],.021)
      torpedo(-.641,1.679,s*.861,1.374,.223,orange)
      ball(ice,3.649,.841,1.123*s,.121,.133,.194,L)
      cable(steel,[[2.418,1.415,s*1.316],[2.841,2.074,s*.872],[2.855,2.133,0]],.038)
      quad(0x72a6bf,[2.451,1.437,s*1.322],[2.837,2.052,s*.867],[2.855,2.112,0],[2.832,1.455,0],S)
    }
    postLights(-1.324,1.512,-.113,1.772)
    radar(-1.289,2.148,0,.667)
  }
  function kayak(){
    const citrine=0xffc124
    const at=hull([[-2.382,.326,.008],[-1.998,.267,.147],[-1.271,.227,.353],[-.426,.229,.466],
      [.342,.234,.461],[1.463,.259,.308],[2.063,.313,.14],[2.397,.349,.009]],
      [[0,1,citrine],[.096,1.013,black],[.172,1.024,rubber],[.224,1.022,citrine],
       [.478,.997,0xf68d16],[.753,.934,orange],[1.032,.816,red],[1.373,.562,red],[1.662,.014]],
      orange,{cockpit:[-.772,.652,.361,.027],trim:iron,stem:.179})
    for(const s of sides){
      cable(black,[[-.789,.272,.341*s],[-.744,.321,s*.364],[-.22,.324,s*.398],
        [.516,.318,s*.398],[.673,.288,s*.336]],.034,D,18)
      for(const [a,b] of [[-1.83,-.929],[.791,1.744]]){
        const path=[]
        for(let i=0;i<6;i++){
          const x=a+(b-a)*i/5,{z,y}=at(x)
          const p=[x,y+.049,z*.803*s]
          ball(iron,...p,.036,.022,.028,M)
          path.push([x,y+.041,z*.797*s*(i%2===0?1:-1)])
        }
        cable(black,path,.012,D)
      }
      for(let i=0;i<4;i++){
        const x=.677+.103*i,{z,y}=at(x)
        block(chalk,x,y*.616,(z+.012)*s,.062,.098,.013,COAT,-.431,s*.124)
      }
    }
    for(const x of [-1.392,1.225]){
      const y=at(x).y
      disk(black,x,y,0,.192,.026,D,rubber)
      hoop(steel,x,y+.023,0,.177,.014,'y')
    }
    slab(iron,-.283,.135,0,.372,.191,.436,.136)
    slab(black,-.298,.245,0,.427,.119,.489,.123,D)
    for(const s of sides)block(rubber,.017,.236,s*.183,.287,.057,.163,D)
    for(const s of sides)hoop(iron,s*2.201,.355,0,.083,.016,'z',D,16)
    // A feathered touring paddle dips one blade at a time. The centreline
    // runs through the driver's grips, with angled spoon-shaped blades.
    const paddle=part(group,'Double paddle',.048,.513,0)
    use(paddle)
    rod(black,[0,0,-1.126],[0,0,1.126],.026,.026,D,12)
    for(const s of sides){
      rod(steel,[0,0,.181*s],[0,0,.327*s],.033,.033,M)
      for(let i=0;i<7;i++)rod(0x353f45,[0,0,(.19+.019*i)*s],[0,0,(.2+.019*i)*s],.036,.036,D)
      rod(amber,[0,0,.789*s],[0,0,.867*s],.043)
      const blade=(u,v)=>{
        const q=2*v-1,span=.139*pow(sin(PI*u*.951+.047),.527)
        return [q*span,.031*sin(PI*u)+q*q*.037+.037*q,s*(.936+u*.627)]
      }
      patch((u,v)=>tint(u>.74?amber:0x1a788e,.836+.149*cos(PI*v)),16,6,blade)
      for(const v of [0,.5,1])cable(v===.5?steel:navy,Array.from({length:17},(_,i)=>blade(i/16,v)),.011)
    }
    use()
    move(({t,speed,travel,steer,action,brake})=>{
      const rate=.728*travel+t*.473
      const power=.231+.641*Math.min(1,abs(speed)/2)+.136*action
      paddle.rotation.order='YXZ'
      paddle.rotation.x=.709*power*sin(rate)+.043*steer
      paddle.rotation.y=.415*power*cos(rate)-.208*steer
      paddle.rotation.z=.26*brake+.209*sin(2*rate)
      paddle.position.y=.731+.043*cos(rate*2)
    })
  }

  function trimaran(){
    const jade=0x00adb5
    const at=hull([[-4.627,.441,.362],[-3.763,.623,.673],[-1.418,.664,.735],[.637,.715,.741],
      [2.277,.747,.553],[3.985,.841,.28],[4.683,.911,.029]],
      [[0,1,black],[.104,1.02,jade],[.173,1.014,chalk],[.34,1.012,jade],[.652,.939,navy],
       [.799,.884,cyan],[.864,.819,navy],[1.236,.731,black],[1.59,.018]],black,
      {cockpit:[-1.815,-.091,.516,.464],stem:.196})
    helm('modern',.41)
    for(const s of sides){
      const pontoon=part(group,'Wave skimmer',0,0,1.744*s)
      pontoon.userData.fixed=true
      use(pontoon)
      hull([[-3.161,.428,.132],[-2.681,.479,.275],[-1.162,.491,.319],[1.482,.531,.317],
        [3.716,.579,.16],[4.286,.61,.006]],
        [[0,1,jade],[.234,1.021,black],[.322,1.029,ice],[.423,1.015,chalk],
          [.711,.872,jade],[.89,.694,navy],[1.309,.438,black],[1.582,.001]],chalk,{trim:navy,stem:.153})
      cable(jade,[[-3.18,.436,0],[-1.323,.521,0],[1.323,.551,0],[3.622,.594,0],[4.276,.619,0]],.021)
      use()
      const spar=(x,u,v)=>{
        const z=.552+1.219*u
        return [x+.449*(v-.5)-.377*u,.624+.231*sin(PI*u)-.097*u+.046*sin(PI*v),s*z]
      }
      for(const x of [-2.03,1.36]){
        patch(jade,19,6,(u,v)=>spar(x,u,v))
        patch(black,19,6,(u,v)=>{
          const [X,Y,Z]=spar(x,u,v)
          return [X,Y-.097,Z]
        },D)
        for(const v of [0,1])patch(chalk,17,1,(u,w)=>{
          const [X,Y,Z]=spar(x,u,v)
          return [X,Y-.097*w,Z]
        })
      }
      for(let i=0;i<16;i++){
        const x=-2.128+i*.192
        rod(slate,[x,.589,s*.693],[x-.371,.518,s*1.617],.011,.011,D,5)
      }
      for(let j=0;j<6;j++)rod(iron,[-2.324,.596-j*.015,s*(.747+j*.164)],[1.071,.593-j*.016,s*(.747+j*.164)],.012)
      const foil=part(group,'L foil',-.644,.164,s*2.034)
      use(foil)
      block(black,0,-.421,0,.322,.948,.081,D,.211)
      block(jade,.136,-.856,s*-.482,.524,.061,.988,COAT,.133,0,s*.196)
      block(ice,.015,-.057,0,.329,.153,.099)
      use()
      move(({action,steer})=>{
        foil.rotation.x=-s*(1.085-.878*action)+steer*.183
        foil.rotation.z=.136*action
      })
      rod(steel,[-3.617,.493,s*.359],[-3.464,1.307,s*.954],.049)
      block(black,-3.531,1.364,s*1.023,.689,.414,.046,COAT,-.276)
      for(let j=0;j<5;j++){
        const x=1.489+.114*j,{z,y}=at(x)
        block(black,x,y*.669,s*z,.054,.247,.053,D,-.47,.177*s)
      }
      ball(s>0?lime:red,3.405,.593,s*1.789,.094,.045,.042,L)
    }
    block(jade,-3.46,1.378,0,.442,.071,2.173,COAT,-.154)
    block(ice,-3.468,1.413,0,.047,.026,2.166)
    fairing(jade,[[.018,.486,.501,.011],[.362,.611,1.112,.606],[.694,.671,1.279,.627],
      [1.286,.734,.982,.548],[2.666,.751,.937,.421],[4.541,.891,.912,.004]])
    fairing(black,[[-3.236,.603,.618,.012],[-2.639,.617,1.314,.541],[-2.063,.61,1.517,.518],[-1.745,.617,.831,.463],[-1.654,.654,.681,.013]])
    const deflector=(u,v)=>{
      const q=2*u-1
      return [.683-.492*v-q*q*.669,1.193-.473*q*q+v*(.557-.183*q*q),q*.641]
    }
    patch(0x3e788b,25,4,deflector,S)
    cable(iron,Array.from({length:30},(_,i)=>deflector(i/29,1)),.024,M)
    for(const s of [0,1])rod(iron,deflector(s,0),deflector(s,1),.029)
    postLights(-2.527,1.201,-.385,.842)
  }
  function cargo(){
    const at=hull([[-13.149,2.057,1.813],[-12.374,2.062,2.378],[-10.536,2.023,2.737],
      [-6.174,1.968,2.82],[5.473,1.983,2.816],[9.16,2.144,2.479],
      [11.733,2.376,1.486],[13.171,2.487,.11]],keel(0x175468,red),slate,{stem:1.063})
    rim(at,-13.021,13.063,33,.244)
    fittings(at,[-12.177,-10.591,-6.352,6.873,10.487],1.39)
    // Aft island and bridge wings with stacked accommodation windows.
    slab(chalk,-8.029,2.885,0,3.561,1.861,3.874,.264)
    for(const s of sides){
      for(let j=0;j<3;j++)for(let i=0;i<7;i++)
        block(0x235267,-9.469+i*.447,2.403+j*.573,s*1.941,.263,.237,.029,W)
      for(const y of [2.12,2.691,3.236,3.81])
        block(fog,-8.083,y,2.022*s,3.543,.06,.236)
      for(let i=0;i<4;i++){
        const x=-11.959+i*.372
        torpedo(x,2.408,s*1.397,.178,.12)
      }
      lifeRing(-8.191,3.527,2.084*s)
    }
    house(-7.881,3.831,0,3.644,.587,4.738,ivory,{slope:-.104,bay:.449})
    slab(chalk,-7.842,4.488,0,3.967,.099,5.317,.192,COAT,slate)
    helm('modern',4.539)
    mast(-9.184,4.536,0,.726)
    postLights(-6.428,4.524,-1.936,1.31)
    for(const s of sides){
      rail([[-9.514,4.534,s*2.403],[-8.22,4.534,2.403*s],[-6.176,4.534,2.403*s],[-5.973,4.534,0]],.249)
      slab(red,-10.754,3.159,s*.709,.961,2.286,.925,.115)
      slab(black,-10.754,4.444,s*.709,1.008,.317,.978,.136)
      ribs(-10.773,3.976,1.181*s,5,.119,.362)
      disk(iron,10.982,2.251,.644*s,.286,.286,M)
      disk(steel,10.982,2.537,.644*s,.364,.097,M)
    }
    // Packed dry containers with corner castings, ribs and striped seals.
    const colours=[0xc65631,0x327778,0xddac52,0x4b7290,0xc8d4ca,0x885744,0x176a80,0xd0534b]
    function crate(x,y,z,c,side,end){
      block(c,x,y,z,2.117,.777,.837,D)
      for(const a of sides){
        block(tint(c,.754),x,y+.383,z+.408*a,2.161,.055,.048,D)
        if(end){
          block(tint(c,.73),x+1.07*a,y,z,.039,.713,.736,D)
          for(const j of [-1,1])block(steel,x+1.099*a,y,z+.222*j,.026,.673,.023,M)
        }
      }
      if(side){
        for(let i=0;i<12;i++)block(tint(c,.773),x-.91+i*.166,y,z+side*.426,.063,.654,.031,D)
        block(cream,x-.612,y+.181,z+side*.451,.361,.119,.018,D)
        block(tint(c,.515),x-.657,y+.182,z+side*.463,.221,.038,.016,D)
      }
    }
    const cream=0xf6e7be
    for(let i=0;i<6;i++)for(let j=0;j<5;j++){
      const n=i===5||i===0&&j>1?2:3
      for(let k=0;k<n;k++){
        if(i===3&&j===2&&k===2)continue
        crate(-4.401+i*2.254,2.49+.852*k,(j-2)*.941,colours[(i*7+j*3+k*5)%8],
          j===0?-1:j===4?1:0,i===5||!i||k===2)
      }
    }
    // Rail trolley translates across the gantry, cables pay out in sync.
    const x=2.363
    for(const s of sides){
      slab(amber,x,2.202,s*2.564,1.48,.254,.371,.062)
      for(const a of sides)rod(amber,[x+.573*a,2.24,s*2.564],[x+.416*a,5.932,s*2.564],.099,.069,COAT)
      block(amber,x+.417*s,5.941,0,.227,.254,5.566)
      block(iron,x+.417*s,5.819,0,.238,.068,5.57,M)
    }
    const trolley=part(group,'Gantry trolley',x,5.854,0)
    use(trolley)
    slab(amber,0,.142,0,1.341,.281,.942,.134)
    block(black,0,.328,0,.492,.097,.497)
    const cableDrum=part(trolley,'Trolley cables')
    use(cableDrum)
    for(const a of sides)for(const s of sides)rod(iron,[.374*a,0,s*.276],[.781*a,-1,s*.324],.019)
    const load=part(trolley,'Suspended container')
    use(load)
    slab(amber,0,0,0,1.782,.122,.827,.083)
    crate(0,-.477,0,0xff741a,1,true)
    use()
    move(({action,t})=>{
      const reach=Math.max(0,(action-.59)/.41)
      trolley.position.z=reach*3.316
      cableDrum.scale.y=1.169-.619*Math.min(1,action*1.64)
      load.position.y=-cableDrum.scale.y
      load.rotation.x=.033*sin(t*3.17)*reach
    })
  }

  function icebreaker(){
    const at=hull([[-9.087,1.436,1.416],[-8.437,1.434,1.97],[-7.129,1.446,2.143],[-3.642,1.46,2.244],
      [.639,1.662,2.262],[4.737,1.954,2.244],[7.468,2.378,1.891],[8.677,2.751,1.057],[9.133,2.849,.166]],
      [[0,1,ivory],[.109,1.013,red],[.237,1.004,red],[.327,.998,chalk],[.394,.993,red],[.686,.944,0xc52b20],
       [.783,.927,black],[.835,.921,iron],[.887,.901,0x212d35],[1.337,.746,0x623436],[1.588,.124]],slate,
      {stem:1.514,trim:steel})
    rim(at,-8.817,9.082,27,.289)
    fittings(at,[-7.676,-3.311,3.811,6.28],1.161)
    slab(chalk,1.327,2.106,0,5.462,1.124,3.724,.568)
    slab(iron,1.217,2.669,0,5.874,.149,4.223,.341,COAT,slate)
    house(1.291,2.716,0,5.114,.756,3.923,ivory,{slope:-.081,cut:.417,bay:.472})
    slab(red,1.263,3.523,0,5.482,.165,4.311,.469,COAT,slate)
    helm('modern',3.591)
    mast(.157,3.581,0,.981)
    flag(.215,6.177,0,.942)
    for(const s of sides){
      rail([[-1.161,3.612,1.931*s],[.641,3.612,1.933*s],[2.476,3.612,1.933*s],[3.771,3.612,1.883*s],[3.931,3.612,0]],.244)
      slab(orange,-2.351,2.563,1.087*s,1.504,2.204,1.273,.25)
      slab(iron,-2.451,3.759,1.087*s,1.326,.35,1.207,.253,M,black)
      ribs(-2.396,3.209,1.722*s,8,.125,.491)
      for(const x of [-.808,.501,1.793,3.187])block(0x214857,x,2.243,s*1.875,.541,.267,.034,W)
      for(const x of [-1.061,.922,2.917])lifeRing(x,2.667,s*2.113,.91)
      pole(iron,.457,3.599,s*1.209,.627,.091)
      ball(chalk,.457,4.316,s*1.209,.376,.371,.376)
      slab(orange,-4.328,1.928,s*1.438,1.996,.938,.63,.086,COAT,ivory)
      torpedo(-4.398,2.528,s*1.421,1.328,.144)
      // A side-mounted survey boom with a forward-looking lamp and hood.
      pole(iron,3.766,3.518,1.331*s,.468,.096)
      const lamp=part(group,'Searchlight',3.766,4.032,s*1.331)
      use(lamp)
      rod(slate,[-.183,0,0],[.197,0,0],.174,.263,M,18)
      rod(chrome,[.199,0,0],[.246,0,0],.267,.269,M,18)
      rod(ivory,[.247,0,0],[.251,0,0],.216,.216,L,18)
      const beam=part(lamp,'Lamp shaft')
      use(beam)
      rod(0xffefb8,[.248,0,0],[5.661,0,0],.203,.918,S,18)
      use()
      move(({t,action,steer})=>{
        lamp.rotation.order='YXZ'
        lamp.rotation.y=-s*(.36+.498*sin(2.51*t)*action)+steer*.185
        lamp.rotation.z=-.123+action*(.131*cos(1.22*t)+.092)
        beam.visible=action>.032
        beam.scale.set(1,action,action)
        const m=beam.children[0]?.material
        if(m)m.opacity=.093*action
      })
    }
    slab(slate,-6.804,1.541,0,3.827,.163,3.871,.666,COAT,deckGrey)
    hoop(amber,-6.833,1.637,0,1.519,.051,'y',COAT,39)
    block(chalk,-6.833,1.639,0,.168,.019,1.391)
    for(const s of sides)block(chalk,-6.833,1.641,.65*s,1.534,.018,.181)
    for(const s of sides){
      pole(black,6.307,2.134,s*.93,.433,.195)
      disk(steel,6.307,2.545,.93*s,.257,.086,M)
      cable(iron,[[6.313,2.586,s*.826],[7.244,2.462,s*1.031],[8.251,2.718,s*.584]],.049)
    }
  }
  const builders={trawler,lifeboat,ferry,paddle,clipper,hover,kayak,trimaran,cargo,icebreaker}
  builders[id]()
}
