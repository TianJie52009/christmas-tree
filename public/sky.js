import {randomSequence,palettes} from './tree.js'

const tau=Math.PI*2
const rand=randomSequence(123456)
function halo(ctx,x,y,w,h,hex,alpha){
  ctx.save()
  ctx.translate(x,y);ctx.scale(w,h)
  const g=ctx.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,'#'+hex);g.addColorStop(.32,'#'+hex+'72');g.addColorStop(1,'#'+hex+'00')
  ctx.globalAlpha=alpha;ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2)
  ctx.restore()
}

export function paintSky(canvas,{w,h,dpr,unit,center,theme}){
  const c=canvas.getContext('2d'),color=palettes[theme],r=randomSequence(123)
  c.setTransform(dpr,0,0,dpr,0,0)
  const x=w/2,y=center+unit*.46
  c.fillStyle='#04040d';c.fillRect(0,0,w,h)
  c.globalCompositeOperation='lighter'
  halo(c,x,center,unit*1.2,h,'34224c',.28)
  halo(c,x,center,unit*.77,unit*.86,color[0],.16)
  halo(c,x,y,w*.79,unit*.23,color[0],.088)
  halo(c,x,y,unit*.64,unit*.105,color[1],.19)
  halo(c,x,y,unit*.46,unit*.053,color[4],.16)
  // Distant wisps and stardust, baked once per viewport or theme.
  for(let i=0;i<130;i++){
    const u=r(), l=unit*(r()*.27+.06)
    const v=center+Math.sin(u*6.7+1.1)*h*.23+(r()+r()-1)*h*.19
    halo(c,u*w,v,l*1.6,l,i%3?'7c66cd':color[0],.006+r()*.014)
  }
  for(let i=0;i<Math.min(5700,Math.round(w*h/195));i++){
    const u=r()*w,v=r()*h,size=r()**5*1.25+.28
    c.fillStyle=i%3===0?'#'+color[2]:'#ffe3cc'
    c.globalAlpha=(.07+.55*r()**2)*Math.min(1,size+.15)
    c.fillRect(u,v,size,size)
    if(size>1.42)halo(c,u,v,size*8,size*8,i%2?color[1]:'ffca98',.13)
  }
  // Curtains of light, backlit mountain ridges, and their reflection in the ice.
  const horizon=center+unit*.245
  const northern=['bf679d','ff994d','33dfd4','56e8a4'][theme]
  const southern=['716cde','b04b81','5d7cff','3b90c1'][theme]
  const beam=(hue,alpha)=>{
    const g=c.createLinearGradient(0,-1,0,.26)
    for(const [at,a] of [[0,0],[.32,.09],[.67,.44],[.78,1],[.83,.35],[1,0]])
      g.addColorStop(at,'#'+hue+Math.round(a*alpha*255).toString(16).padStart(2,'0'))
    return g
  }
  const green=beam(northern,.29),blue=beam(southern,.23)
  for(let i=0;i<w;i+=1.25){
    const u=i/w,bend=Math.sin(7*u+.4)+.32*Math.sin(19*u)+.11*Math.sin(31*u)
    const strength=.63+.21*Math.sin(u*73+bend*8)+r()*.15
    const height=h*(.23+.18*r()+.08*Math.sin(11*u))
    c.save()
    c.translate(i,horizon-h*(.206+.062*bend))
    c.transform(1,0,-height*.14,height,0,0)
    c.globalAlpha=strength
    c.fillStyle=blue;c.fillRect(0,-1.19,1.45,1.26)
    c.fillStyle=green;c.fillRect(0,-1,1.45,1.26)
    c.restore()
  }
  c.globalCompositeOperation='source-over'
  for(let j=0;j<3;j++){
    const ridge=['#18152e','#0d1022','#080917'][j]
    c.globalAlpha=.88;c.fillStyle=ridge
    for(let i=0;i<w;i++){
      const u=i/w
      const hill=(Math.sin(u*15+j*3)+.43*Math.sin(u*35-j)+.15*Math.sin(u*83+j)+r()*.07)
      const elevation=(2-j)*(.051+.027*hill)*h
      const height=unit*(.008+r()**3*.044)
      const v=horizon-elevation-height*.21
      c.fillRect(i,v,1.3,horizon-v+1)
      if(i%4===0){
        c.beginPath();c.moveTo(i,v-height)
        c.lineTo(i-height*.21,v+1);c.lineTo(i+height*.21,v+1);c.fill()
      }
    }
  }
  const lake=c.createLinearGradient(0,horizon,0,h)
  lake.addColorStop(0,'#0a0a1a');lake.addColorStop(1,'#04040e')
  c.fillStyle=lake;c.globalAlpha=1;c.fillRect(0,horizon,w,h-horizon)
  c.globalCompositeOperation='lighter'
  halo(c,x,horizon,unit*1.7,unit*.18,southern,.21)
  halo(c,x,y,unit*.68,unit*.22,color[1],.15)
  halo(c,x,y,unit*.53,unit*.08,color[2],.12)
  for(let i=0;i<10400;i++){
    const v=r()**1.8,u=r()*w
    const shine=Math.exp(-Math.abs(u-x)/(unit*.28))
    c.globalAlpha=(.03+.33*r()**4)*(.33+.74*shine)*(1-v)
    c.fillStyle='#'+(i%4===0?color[5]:i%3?northern:southern)
    c.fillRect(u,horizon+v*(h-horizon),(.5+r()*8)*(1+v),r()*.8+.3)
  }
  for(let i=0;i<2900;i++){
    const u=(r()-.5)*Math.max(w,unit*2.9),distance=r()**2
    const v=y+unit*(distance*.31-.032)+r()*5
    c.fillStyle=i%2?'#'+color[2]:'#ffce96'
    c.globalAlpha=(1-Math.min(1,Math.abs(u)/(unit*1.36)))*(.04+r()*.51)*(1-distance)
    const size=.32+r()**4*1.75
    c.fillRect(u+x,v,size*(1+distance*3),size*.69)
  }
  c.globalAlpha=1;c.globalCompositeOperation='source-over'
}

const dust=Array.from({length:166},()=>[rand(),rand(),rand(),rand()*tau,rand()**4])
const fireworks=[]
export function wish(x,y,color,delay=0) {
  for(let i=0;i<106;i++){
    const a=tau*i/106, radius=Math.sqrt(rand())*175
    fireworks.push({x,y,vx:Math.cos(a)*radius,vy:Math.sin(a)*radius,life:-delay,end:1.2+rand(),color:i%3?color:'ffde9e'})
  }
  if(fireworks.length>848)fireworks.splice(0,fireworks.length-848)
}
function flare(c,x,y,r,color,opacity) {
  halo(c,x,y,r,r,color,opacity*.48)
  c.globalAlpha=opacity;c.fillStyle='#fff8e8'
  c.beginPath();c.moveTo(x-r*.74,y)
  for(const [a,b] of [[0,-1],[.74,0],[0,1],[-.74,0]])c.quadraticCurveTo(x,y,x+a*r,y+b*r)
  c.fill()
}
// A comet writes an ascending helix. Sample its tail in world space to keep
// the length constant on both high-refresh displays and slower phones.
function comet(c,w,center,unit,intro,spin,color){
  const q=intro/.83, fade=Math.min(1,(1-intro)*8)
  let last
  for(let i=0;i<=94;i++){
    const u=q-i*.00155
    if(u<0)break
    const t=Math.min(1,u)
    const a=(1-t)*tau*5.65+.52+spin*.74
    const r=(1-t)*.452
    const z=r*Math.cos(a),k=unit/(1-z*.335)
    const x=w*.5+Math.sin(a)*r*k
    const y=center-(-.45+.95*t-.012*z)*k
    const alpha=(1-i/95)**2*fade
    if(i===0){
      const size=unit*(.062+Math.max(q-1,0)*.74)
      halo(c,x,y,size*2.5,size*2.5,color[4],alpha*.62)
      flare(c,x,y,size,color[5],alpha)
    }else{
      c.globalAlpha=alpha;c.strokeStyle='#'+color[5];c.lineWidth=.6+1.7*alpha
      c.beginPath();c.moveTo(last.x,last.y);c.lineTo(x,y);c.stroke()
      if(i%3===0)halo(c,x,y,11,11,color[4],alpha*.55)
      c.fillStyle='#fff4cd'
      c.fillRect(x+Math.sin(i*574.1)*i*.29,y+Math.cos(i*51.1)*i*.24,2,2)
    }
    last={x,y}
  }
}
// Fine luminous helix. Split each turn at the silhouette so the part behind
// the tree looks like a reflection, and send a moving highlight along it.
function ribbon(c,unit,x,center,angle,time,spread,intro,color){
  const visibility=(1-Math.min(1,spread*1.65))**2
  if(!visibility || intro<.03)return
  const head=Math.max(0,1-intro/.83)
  const turns=5.65,phase=.52+angle*.74
  let lastX,lastY
  for(let i=0;i<=650;i++){
    const t=head+(1-head)*i/650
    const a=phase+turns*tau*t
    const r=.006+.461*t**1.08+.011*Math.sin(17*t)*t
    const z=Math.cos(a)*r,k=unit/(1-.13*z)
    const px=x+Math.sin(a)*r*k
    const py=center-(.463-t*.897-.017*z)*k
    if(i){
      const glow=(Math.cos(a)+1)*.5
      const shine=Math.max(0,Math.sin(t*32+time*2.35))**16
      const lum=visibility*(.16+.72*glow+.18*shine)*Math.min(1,intro*5)
      c.beginPath();c.moveTo(lastX,lastY);c.lineTo(px,py)
      c.globalAlpha=lum*.28;c.strokeStyle='#'+color[1];c.lineWidth=unit*.011;c.stroke()
      c.globalAlpha=lum;c.strokeStyle='#'+color[2];c.lineWidth=Math.max(1.25,unit*.0037);c.stroke()
      c.globalAlpha=lum*.94;c.strokeStyle='#fff7e5';c.lineWidth=Math.max(.6,unit*.0017);c.stroke()
      if(i%31===0 && glow>.35)flare(c,px,py,5+shine*14,color[2],lum)
    }
    lastX=px;lastY=py
  }
  c.globalAlpha=1
}
export function paintEffects(c,{w,h,time,dpr,theme,dt,unit,reduced,spread,center,intro,angle}){
  c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h)
  c.globalCompositeOperation='lighter'
  const color=palettes[theme]
  ribbon(c,unit,w/2,center,angle,time,spread,intro,color)
  for(const [a,b,s,p,r] of dust){
    const x=a*w+Math.sin(time*.32+p)*17
    const y=((b*h+time*(3+s*14))%(h+50))-25
    const alpha=(.65+.35*Math.sin(time*(.5+r)+p))*(.34+s*.66)
    const hue=s>.55?color[2]:'ffd79b'
    if(s>.958)flare(c,x,y,(4+11*r)*alpha+2,hue,alpha)
    else if(r>.86)halo(c,x,y,7+s*28,7+s*28,hue,.04+.12*alpha)
    else{
      c.fillStyle='#'+hue;c.globalAlpha=alpha
      c.beginPath();c.arc(x,y,.46+r*2.15,0,tau);c.fill()
      if(r>.24)halo(c,x,y,r*17,r*17,hue,alpha*.5)
    }
  }
  if(!reduced){
    const cycle=time%8.7
    if(cycle<1.35){
      const side=Math.floor(time/8.7)%2?1:-1
      const x=w*(.5+side*(.22+cycle*.24)),y=h*(.01+cycle*.25)
      const g=c.createLinearGradient(x,y,x-side*138,y-76)
      g.addColorStop(0,'#fffde7');g.addColorStop(1,'#'+color[2]+'00')
      c.globalAlpha=Math.sin(cycle/1.35*Math.PI)*.76;c.strokeStyle=g;c.lineWidth=1.3
      c.beginPath();c.moveTo(x,y);c.lineTo(x-side*138,y-76);c.stroke()
      flare(c,x,y,7,color[2],c.globalAlpha)
    }
    if(intro<1)comet(c,w,center,unit,intro,angle,color)
    if(spread<.9 && intro>.23){
      const a=time*1.7,x=w*.5+Math.sin(a)*unit*.49,y=center+unit*(.45+Math.cos(a)*.073)
      flare(c,x,y,17,color[2],.85*(1-spread))
    }
  }
  for(let i=fireworks.length-1;i>=0;i--){
    const p=fireworks[i]
    p.life+=dt
    if(p.life>=p.end){fireworks.splice(i,1);continue}
    if(p.life<0)continue
    const t=p.life,scale=unit/590
    const reach=(1-Math.exp(-t*2.55))*scale
    const x=p.x+p.vx*reach,y=p.y+(p.vy*reach)+36*t*t*scale
    c.globalAlpha=(1-t/p.end)**1.35
    c.strokeStyle='#'+p.color;c.lineWidth=1.6;c.beginPath();c.moveTo(x,y)
    c.lineTo(x-(scale-reach)*p.vx*.19,y-(scale-reach)*p.vy*.19-6*t*scale);c.stroke()
    halo(c,x,y,8,8,p.color,c.globalAlpha*.57)
  }
  c.globalAlpha=1
  if(intro<1){
    // Reveal the sky from the pool of light beneath the rising star.
    const t=Math.min(1,intro/.87)
    const daylight=t*t*(3-2*t)
    const y=center+unit*(.45-.88*t)
    const radius=unit*(.12+t*1.12)
    const veil=c.createRadialGradient(w/2,y,0,w/2,y,radius)
    const darkness=1-daylight
    const light=Math.min(1,t*3.6)
    veil.addColorStop(0,'rgba(1,1,6,'+darkness*(1-.93*light)+')')
    veil.addColorStop(.39,'rgba(1,1,6,'+darkness*(1-.55*light)+')')
    veil.addColorStop(1,'rgba(1,1,6,'+darkness+')')
    c.globalCompositeOperation='source-over'
    c.fillStyle=veil;c.fillRect(0,0,w,h)
    c.globalCompositeOperation='lighter'
    halo(c,w/2,y,radius*.68,radius*.48,'ff9849',.16*Math.sin(t*Math.PI))
    const bloom=Math.sin(Math.PI*Math.max(0,(intro-.79)/.21))
    halo(c,w/2,center-unit*.5,unit*.7,unit*.7,'ffd19a',bloom*bloom*.28)
  }
}
