// Web Audio order for six discrete speaker feeds: L R C LFE Ls Rs.
export function speakerBus(ctx,out,force=false){
 const fx=ctx.createGain(),score=ctx.createGain();
 const limit=()=>{
   const n=ctx.createDynamicsCompressor();
   n.threshold.value=-6;n.knee.value=6;n.ratio.value=8;n.attack.value=.004;n.release.value=.13;
   return n;
 };
 const front=limit();
 let six=force;
 if(!force&&out.maxChannelCount>=6){
    try{out.channelCount=6;six=out.channelCount===6}catch{}
 }
 if(!six){
    fx.connect(front);score.connect(front);front.connect(out);
    return {fx,score,six:false,outlet:front};
 }
 const pins=ctx.createChannelMerger(6);
 pins.channelInterpretation='discrete';
 const center=ctx.createGain(),surround=ctx.createGain(),sub=ctx.createGain(),leftRight=ctx.createChannelSplitter(2);
 function level(n){let v=ctx.createGain();v.gain.value=n;return v}
 function mono(source){
    const m=ctx.createGain();m.channelCount=1;m.channelCountMode='explicit';source.connect(m);return m;
 }
 function filter(freq,type){
    const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=freq;n.Q.value=.71;return n;
 }
 function delay(t){const n=ctx.createDelay(.5);n.delayTime.value=t;return n}
 score.connect(level(.81)).connect(front);fx.connect(level(.71)).connect(front);
 front.connect(leftRight);leftRight.connect(pins,0,0);leftRight.connect(pins,1,1);
 // Close cues stay anchored in front even while the camera moves.
 mono(center).connect(filter(96,'highpass')).connect(level(.79)).connect(limit()).connect(pins,0,2);
 mono(score).connect(level(.15)).connect(center);
 // Restrict the low-frequency feed to music bass, the foghorn and the air rush.
 mono(score).connect(level(.60)).connect(sub);
 mono(sub).connect(filter(94,'lowpass')).connect(filter(103,'lowpass')).connect(level(.51)).connect(pins,0,3);
 // Independent waves and wind in the surrounds, plus early hall reflections from the score.
 score.connect(delay(.047)).connect(level(.234)).connect(surround);
 let ambient=ctx.createChannelSplitter(2);
 surround.connect(filter(114,'highpass')).connect(filter(11300,'lowpass')).connect(limit()).connect(ambient);
 for(let i=0;i<2;i++){
   let a=delay(i?.021:.011);ambient.connect(a,i);a.connect(level(.69)).connect(pins,0,i+4);
 }
 pins.connect(out);return {fx,score,six:true,center,surround,sub};
}
