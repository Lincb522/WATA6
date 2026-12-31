// Runs before the 3D bundle. The same carousel is moved to the gallery after
// startup, so returning to the covers never starts a second game or mixer.
const by=id=>document.getElementById(id)
const layer=by('loading'),gallery=by('coverGallery'),notes=by('releaseNotes')
const art=by('reelArt'),controls=by('coverSelector'),copy=by('coverLabel')
const cards=Array.from(by('artList').children)
const play=controls.querySelector('.playArt')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const params=new URLSearchParams(location.search)
const number=n=>String(n).padStart(2,'0')
const panels=[...notes.querySelectorAll('.newsText section')]
const text=notes.querySelector('.newsText')
let intro=true,manual=params.has('gallery'),index=0,request=0,timer,swipe
let halted=reduce.matches,advance,displayed=0
const elapsed=()=>window.clearTimeout(timer)
const active=()=>intro||gallery.open
const schedule=()=>{
 elapsed()
 if(active()&&!notes.open&&!document.hidden&&!halted)timer=setTimeout(()=>select(index+1),6300)
}
function display(i){
 const tile=cards[i]
 displayed=i
 copy.querySelector('span').textContent=tile.dataset.place
 copy.querySelector('h1').textContent=tile.dataset.title
 by('artNo').textContent=number(i+1)
 for(const card of cards)card.setAttribute('aria-pressed',String(card===tile))
 if(!reduce.matches)copy.animate?.([{opacity:.27,translate:'-10px 0'},{opacity:1,translate:'0 0'}],{duration:400,easing:'ease-out'})
}
function select(i){
 const seq=++request
 index=(i+cards.length)%cards.length
 const tile=cards[index]
 schedule()
 if(index===displayed&&art.firstChild)return
 const img=new Image()
 img.alt=''
 img.decoding='async'
 img.style.objectPosition=tile.dataset.focus
 img.onload=()=>{
   if(request!==seq||!active())return
   const previous=art.lastElementChild
   art.replaceChildren(...previous?[previous,img]:[img])
   display(index)
   if(previous){
     const anim=!reduce.matches&&img.animate?.([{opacity:0},{opacity:1}],{duration:680,easing:'ease'})
     if(anim)anim.onfinish=()=>previous.remove()
     else previous.remove()
   }
 }
 img.onerror=()=>{if(seq===request){index=displayed;schedule()}}
 img.src=tile.dataset.src
}
function pause(value){
 halted=value
 const label=value?'继续轮播':'暂停轮播'
 play.setAttribute('aria-label',label);play.title=label
 play.querySelector('path').setAttribute('d',value?'M7 5L19 12L7 19Z':'M8 6v12M16 6v12')
 schedule()
}
function onSwipe(node){
 node.addEventListener('pointerdown',e=>{
   if(e.target.closest('button')||!e.isPrimary)return
   swipe={id:e.pointerId,x:e.clientX,y:e.clientY}
 })
 node.addEventListener('pointerup',e=>{
   if(!swipe||swipe.id!==e.pointerId)return
   const dx=document.documentElement.hasAttribute('data-sideways')?e.clientY-swipe.y:e.clientX-swipe.x
   swipe=null
   if(Math.abs(dx)>38)select(index+(dx>0?-1:1))
 })
}
onSwipe(layer);onSwipe(gallery)
cards.forEach((b,i)=>b.onclick=()=>select(i))
play.onclick=()=>pause(!halted)
by('artOf').textContent=number(cards.length)
document.addEventListener('visibilitychange',schedule)
pause(halted)
const tabs=panels.map((section,i)=>{
 const button=document.createElement('button')
 button.innerHTML='<span>'+number(i+1)+'</span>'+section.querySelector('h3').textContent
 button.onclick=()=>{text.scrollTop=section.offsetTop-panels[0].offsetTop;highlight()}
 notes.querySelector('.newsTabs').appendChild(button)
 return button
})
function highlight(){
 let active=0
 for(let i=0;i<panels.length;i++)if(panels[i].offsetTop-panels[0].offsetTop<=text.scrollTop+15)active=i
 if(text.scrollTop>0&&text.scrollTop+text.clientHeight>=text.scrollHeight-2)active=tabs.length-1
 tabs.forEach((b,i)=>b.setAttribute('aria-current',String(i===active)))
 const tab=tabs[active]
 if(tab){
   const nav=tab.parentElement
   if(tab.offsetTop<nav.scrollTop||tab.offsetTop+tab.offsetHeight>nav.scrollTop+nav.clientHeight)nav.scrollTop=tab.offsetTop-5
 }
}
text.onscroll=highlight
by('aboutNotes').onclick=by('bootNotes').onclick=()=>{
 elapsed();notes.showModal();text.scrollTop=0;highlight()
}
by('exitNotes').onclick=()=>notes.close()
notes.addEventListener('close',()=>{
 schedule()
 if(advance&&!manual)advance()
})
by('aboutArt').onclick=()=>{
 gallery.append(art,controls,copy)
 gallery.showModal()
 select(displayed)
}
by('exitArt').onclick=()=>gallery.close()
gallery.addEventListener('close',()=>{elapsed();request++;art.replaceChildren()})
window.addEventListener('keydown',e=>{
 if(notes.open){
   e.stopImmediatePropagation()
   if(e.code==='Escape'){e.preventDefault();notes.close()}
   return
 }
 if(!active())return
 if(['ArrowLeft','ArrowRight'].includes(e.code)){
   e.stopImmediatePropagation();e.preventDefault()
   select(index+(e.code==='ArrowLeft'?-1:1))
 }else if(gallery.open&&e.code==='Escape'){
   e.stopImmediatePropagation();e.preventDefault();gallery.close()
 }
},true)
if(params.has('notes'))by('bootNotes').click()
window.wataLaunch={
 async ready(){
   if(manual||notes.open)await new Promise(resolve=>{
     advance=resolve
     const button=by('enterWata')
     button.hidden=!manual
     button.onclick=()=>resolve()
   })
   advance=null
 },
 finish(){
   intro=false;elapsed();request++
   setTimeout(()=>{if(!active())art.replaceChildren()},650)
 }
}
