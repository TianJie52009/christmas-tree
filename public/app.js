import {makeTree,palettes} from './tree.js'
import {paintSky,paintEffects,wish,clearFireworks} from './sky.js'
import {musicPlayer} from './music.js'
import {handControl} from './hands.js'

const $=id=>document.getElementById(id)
const root=document.documentElement, css=root.style
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const state={intro:0,time:2.8,theme:0,angle:0,turn:0,spread:0,dt:0,reduced:reduced.matches}
// Give native audio the first turn before compiling shaders on slower devices.
// A stalled media request must never keep the scene from appearing.
await Promise.race([window.firstPlayback,new Promise(resolve=>setTimeout(resolve,450))])
const draw=makeTree($('particles')), fx=$('effects').getContext('2d')
let target=0,last=performance.now(),velocity=0,turn=0,drag=null,toastTimer,frameId
let spinAmount=0,spinSpeed=0,spinPhase=0
let dirty=true, resolutionLimit=2, slowFrames=0
function resize(){
  dirty=true
  const w=$('stage').clientWidth,h=$('stage').clientHeight
  const portrait=w/h<.83
  const dpr=Math.min(devicePixelRatio||1,resolutionLimit,Math.sqrt(3600000/(w*h)))
  const unit=Math.min(h*(portrait?.61:.69),w*.994)
  const center=portrait ? h*.452 : h*.421
  const titleY=portrait ? Math.min(h*.715,center+unit*.576) : center+unit*.548
  Object.assign(state,{w,h,dpr,unit,center})
  for(const id of ['sky','particles','effects']){
    $(id).width=Math.floor(w*dpr);$(id).height=Math.floor(h*dpr)
  }
  css.setProperty('--unit',unit+'px')
  css.setProperty('--starY',center-unit*.5+'px')
  css.setProperty('--titleY',titleY+'px')
  paintSky($('sky'),state)
}
function toast(text){
  clearTimeout(toastTimer)
  $('toast').textContent=text;$('toast').classList.add('visible')
  toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),2800)
}
const unlockMusic=musicPlayer($('music'),toast)
const colors=[...$('colors').children]
function choose(index){
  dirty=true
  state.theme=index
  colors.forEach((e,i)=>e.setAttribute('aria-pressed',String(i===index)))
  css.setProperty('--accent',palettes[index][2].match(/../g).map(s=>parseInt(s,16)).join(' '))
  paintSky($('sky'),state)
}
colors.forEach((button,i)=>{
  button.title=button.getAttribute('aria-label')
  button.onclick=()=>choose(i)
})
function scatter(value){
  if(value===target)return
  if(state.intro<1)finishOpening()
  target=value
  $('hint').classList.remove('visible')
  if(!state.reduced && value)wish(state.w/2,state.center,palettes[state.theme][2])
}
function celebrate(){
  const {w,h,theme}=state
  const lines=['愿你被爱包围，也被世界温柔以待','愿你想见的人，此刻也在想你','愿你眼里有光，心里有暖','愿每一个期待，都有美好的回音','愿我们明年也一起看雪']
  toast(lines[Math.floor(Math.random()*lines.length)])
  if(!state.reduced){
    const hue=palettes[theme]
    wish(w*.21,h*.35,hue[2])
    wish(w*.78,h*.29,hue[5],.34)
    wish(w*.44,h*.21,hue[1],.83)
  }
}
$('wish').onclick=celebrate
const stage=$('touch')
stage.onpointerdown=e=>{
  if(!e.isPrimary || e.button!==0)return
  stage.setPointerCapture(e.pointerId)
  drag={unlock:$('hint').classList.contains('unlock'),start:e.clientX,y:e.clientY,x:e.clientX,t:e.timeStamp,moved:false}
  velocity=0
}
stage.onpointermove=e=>{
  if(!drag||!e.isPrimary)return
  if(Math.hypot(e.clientX-drag.start,e.clientY-drag.y)>6)drag.moved=true
  if(!drag.moved)return
  const dx=(e.clientX-drag.x)*4.4/state.unit
  velocity=Math.max(-4,Math.min(4,dx*1000/Math.max(8,e.timeStamp-drag.t)))
  dirty=true;state.angle+=dx;turn+=dx;drag.x=e.clientX;drag.t=e.timeStamp
}
stage.onpointerup=e=>{
  if(!drag || !e.isPrimary)return
  const unlocked=unlockMusic()
  if(!drag.moved && !drag.unlock && !unlocked && state.intro===1){
    if(!target && Math.hypot(e.clientX-state.w/2,e.clientY-state.center+state.unit*.5)<Math.max(28,state.unit*.085))celebrate()
    else scatter(1-target)
  }
  if(e.timeStamp-drag.t>88)velocity=0
  drag=null
}
stage.onlostpointercapture=stage.onpointercancel=()=>{drag=null}
stage.onclick=e=>{if(e.detail===0 && !unlockMusic() && state.intro===1)scatter(1-target)}
document.addEventListener('click',e=>{
  if(!e.target.closest('#music'))unlockMusic()
})
function control(signal){
  spinAmount=signal?.spin??0
  if(signal?.replay && !drag){replayOpening();return}
  if(state.intro<1 || drag)return
  if(signal?.mode==='open')scatter(1)
  if(signal?.mode==='fist')scatter(0)
}
const hands=handControl({toast,control,celebrate})
$('gesture').onclick=hands.toggle
const full=$('fullscreen')
if(!document.fullscreenEnabled)full.hidden=true
full.onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await root.requestFullscreen()}
  catch{toast('当前浏览器暂不支持全屏')}
}
document.addEventListener('fullscreenchange',()=>{
  full.setAttribute('aria-label',document.fullscreenElement?'退出全屏':'全屏')
  full.querySelector('use').setAttribute('href',document.fullscreenElement?'#small':'#full')
})
addEventListener('keydown',e=>{
  if(e.target!==stage && e.target!==$('music'))unlockMusic()
  if(e.key==='Escape')scatter(0)
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    const dx=e.key==='ArrowLeft'?-.3:.3
    dirty=true;state.angle+=dx;turn+=dx
  }
})
let hintTimer
const smooth=p=>{p=Math.max(0,Math.min(1,p));return p*p*(3-2*p)}
function finishOpening(){
  state.intro=1
  document.body.classList.remove('unlit','opening')
  css.removeProperty('--dawn')
  css.removeProperty('--skyLight')
  $('crown').style.setProperty('--starSize','1')
  $('hint').classList.add('visible')
  clearTimeout(hintTimer)
  hintTimer=setTimeout(()=>$('hint').classList.remove('visible'),5000)
  $('replay').setAttribute('aria-label','重播入场')
}
$('replay').onclick=()=>{
  if(state.intro<1){clearFireworks();finishOpening();return}
  replayOpening()
}
function replayOpening(){
  dirty=true
  clearTimeout(hintTimer)
  state.intro=0;state.spread=0;target=0;velocity=0;turn=0;state.angle=0
  spinPhase=0;spinSpeed=0
  clearFireworks()
  $('hint').classList.remove('visible')
  $('crown').style.setProperty('--starSize','0')
  $('replay').setAttribute('aria-label','跳过入场')
  document.body.classList.add('opening','unlit')
  last=performance.now()
}
function enter(elapsed){
  if(state.intro===1)return
  if(state.reduced){finishOpening();return}
  const before=state.intro
  const q=state.intro=Math.min(1,before+elapsed/11667)
  document.body.classList.remove('unlit')
  css.setProperty('--dawn',.21+.79*smooth((q-.53)/.42))
  css.setProperty('--skyLight',.19*smooth(q/.18)+.81*smooth((q-.68)/.25))
  const {w,h,theme,unit,center}=state,colors=palettes[theme]
  const crossed=t=>before<t&&q>=t
  if(crossed(.122))wish(w*.18,h*.32,colors[2])
  if(crossed(.203))wish(w*.79,h*.29,colors[5])


  if(crossed(.856)){
    wish(w*.19,h*.35,colors[2]);wish(w*.81,h*.29,colors[5],.37)
    wish(w*.30,h*.17,'8ef8fb',.92);wish(w*.73,h*.42,colors[2],1.43)
  }
  if(crossed(.883))document.body.classList.remove('opening')
  const p=Math.min(1,Math.max(0,(q-.571)/.07))
  $('crown').style.setProperty('--starSize',1-Math.pow(1-p,3)*Math.cos(p*6.4))
  if(q===1)finishOpening()
}
function frame(now){
  const elapsed=Math.max(0,now-last)
  const dt=state.dt=Math.min(.07,elapsed/1000)
  last=now
  if(state.reduced!==reduced.matches)dirty=true
  state.reduced=reduced.matches
  enter(dt*1000)
  if(!state.reduced && elapsed>38 && !drag)slowFrames++
  else slowFrames=Math.max(0,slowFrames-1)
  if(slowFrames>=24 && state.dpr>.85){
    resolutionLimit=Math.max(.85,state.dpr*.8)
    slowFrames=0
    resize()
  }
  const requestedSpeed=state.intro===1 && !drag ? spinAmount*4.9 : 0
  spinSpeed+=(requestedSpeed-spinSpeed)*(1-Math.exp(-dt*(requestedSpeed>spinSpeed?10:6)))
  if(!drag && spinSpeed>.005){
    const step=spinSpeed*dt
    state.angle+=step
    spinPhase=(spinPhase+step)%(2*Math.PI)
    dirty=true
  }
  // Let the heart face the viewer again after the rotation coasts to a stop.
  if(!spinAmount && spinSpeed<.12){
    const rest=Math.round(spinPhase/Math.PI)*Math.PI
    spinPhase+=(rest-spinPhase)*(1-Math.exp(-dt*2.4))
    if(Math.abs(rest-spinPhase)<.001)spinPhase=rest
  }
  if(state.spread<.001)spinPhase=0
  if(!state.reduced){
    state.time+=dt
    if(!drag){
      velocity*=Math.exp(-3.7*dt)
      state.angle+=dt*(velocity+.114)
      turn+=dt*velocity
      turn*=Math.exp(-1.4*dt)
    }
  }
  if(state.reduced && !dirty && state.spread===target && state.turn===turn+spinPhase){
    frameId=requestAnimationFrame(frame)
    return
  }
  dirty=false
  state.turn=turn+spinPhase
  const before=state.spread
  const gap=target-before
  if(state.reduced || Math.abs(gap)<.001)state.spread=target
  else state.spread+=Math.max(-dt*.77,Math.min(dt*.77,gap))
  if(before!==state.spread)$('crown').style.setProperty('--starSize',Math.max(0,1-state.spread*1.72))
  draw(state);paintEffects(fx,state)
  frameId=requestAnimationFrame(frame)
}
document.addEventListener('visibilitychange',()=>{
  cancelAnimationFrame(frameId)
  if(document.hidden)hands.stop()
  else {last=performance.now();frameId=requestAnimationFrame(frame)}
})
addEventListener('pagehide',hands.dispose)
addEventListener('pageshow',e=>{if(e.persisted)hands.preload()})
addEventListener('resize',resize)
$('particles').addEventListener('webglcontextrestored',()=>location.reload())
resize()
frameId=requestAnimationFrame(frame)
// Start model loading after the first paint, without opening the camera.
requestAnimationFrame(()=>setTimeout(hands.preload,0))
