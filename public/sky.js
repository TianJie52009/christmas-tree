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
export function clearFireworks(){fireworks.length=0}
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))

// Three connected flights: skim the lake, trace the heart, fly through its centre.
function trailPoint(u){
  if(u<.28){
    const t=smooth(u/.28)
    return [Math.sin(t*tau)*(.34-.20*t),.25+.18*t+.17*Math.sin(t*Math.PI),.49*(1-t)]
  }
  if(u<=.85){
    const a=Math.PI+(u-.28)/.57*tau
    return [.337*Math.sin(a)**3,
      -(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))*.021+.073,
      Math.sin(a)*.21]
  }
  const t=smooth((u-.85)/.15)
  return [.09*Math.sin(t*Math.PI),.43*(1-t),t*.58]
}
function drawHeart(c,w,center,unit,q,color){
  const progress=Math.min(1,q/.236)
  const fade=1-smooth((q-.196)/.083)
  const bright=smooth(q/.035)*fade
  const tail=Math.max(0,Math.min(.279,progress-.26))
  const points=Math.ceil(570*(progress-tail))
  const ink=[color[2],'ffdf9e','9feaff']
  let headX=w*.5,headY=center
  for(let i=0;i<=points;i++){
    const t=progress-i/570
    const [a,b,z]=trailPoint(Math.max(0,t))
    const k=unit/(1-z*.38)
    const x=w*.5+a*k,y=center+b*k
    const luminous=bright*(.78+.22*Math.cos(i*.06))*(t<.279?clamp(1-i/149):1)
    if(!i){headX=x;headY=y}
    const spread=1+Math.sin(i*.015)**2*unit*.013
    for(let lane=0;lane<3;lane++){
      const angle=i*.035+lane*2.094+q*32
      const dx=lane===0?0:Math.sin(angle)*spread
      const dy=lane===0?0:Math.cos(angle)*spread
      c.globalAlpha=luminous*(lane===0?.85:.36)
      c.fillStyle='#'+ink[lane]
      c.fillRect(x+dx,y+dy,1.7,1.7)
      const sparkle=Math.sin(i*834.32+lane*76.7+q*28)
      c.globalAlpha=luminous*(.48+.46*sparkle)
      c.fillRect(x+dx+Math.sin(i*541+lane)*i*.027,y+dy+sparkle*i*.019,1.48,1.48)
    }
    if(i%6===0)halo(c,x,y,15,15,color[2],luminous*.14)
  }
  const r=unit*(.07+.08*smooth((q-.208)/.035))
  halo(c,headX,headY,r*2,r*2,color[2],bright*.57)
  halo(c,headX,headY,r*2.8,r*.034,'fff6d7',bright)
  flare(c,headX,headY,r,color[5],bright)
}
// A fall of sparks from the crown, then a travelling glow at the branch tips.
// These positions are independent of the ornamental ribbon.
const sparks=Array.from({length:178},()=>{
  const a=rand()*tau
  return [Math.sin(a),Math.cos(a),rand(),rand(),rand()]
})
function kindle(c,x,y,unit,q,color){
  const front=clamp((q-.576)/.119)
  const rise=smooth((q-.572)/.044)*(1-smooth((q-.694)/.11))
  const start=y-.5*unit,end=start+unit*.944*front
  const drop=end-start
  if(rise>0 && drop>0){
    halo(c,x,start,unit*.31,unit*.31,color[4],rise*.43)
    halo(c,x,start,unit*.56,unit*.006,'ffda98',rise*.9)
    halo(c,x,end,unit*.084,unit*.116,color[5],rise*.46)
    halo(c,x,start+drop*.55,unit*.052,drop*.81,color[1],rise*.55)
    for(const [dx,dz,u,t,k] of sparks){
      const age=(q-.574-.065*u)/(.125+.044*t)
      if(age<=0 || age>=1)continue
      const opacity=Math.sin(Math.PI*age)
      const r=age*(.06+.45*t)
      const depth=1/(1-.21*dz*r)
      const px=x+unit*r*dx*depth
      const py=start+unit*(.56*age+.48*age*age)*depth
      const size=unit*(.0011+.004*k*k)
      c.globalAlpha=opacity*(.37+.55*k)
      c.fillStyle='#'+(k>.55?color[5]:color[2])
      c.beginPath();c.arc(px,py,size,0,tau);c.fill()
      if(k>.8)halo(c,px,py,size*6,size*6,color[4],opacity*.37)
    }
  }
  // Reflected gold under the tree and a soft colour bloom behind each tier.
  for(let i=0;i<11;i++){
    const depth=(i+1)/11
    const u=(q-.611-.095*depth)/.141
    if(u<=0 || u>=1)continue
    const power=Math.sin(Math.PI*u)**2
    const r=unit*(.033+.38*depth)*(.38+.62*smooth(u*1.6))
    const cy=y+unit*(-.454+.851*depth-.088*(1-u))
    halo(c,x,cy,1.45*r,unit*(.058+.072*depth),color[1],power*.18)
    halo(c,x,cy,r*.82,unit*.058,color[4],power*.13)
    for(const sign of [-1,1]){
      const xx=x+sign*r*(.79+.08*Math.sin(i*14+sign))
      halo(c,xx,cy,r*.38,unit*.055,color[2],power*.36)
      if(i%3===1)flare(c,xx,cy,unit*.028,color[5],power*.88)
    }
  }
  const light=smooth((q-.672)/.062)*(1-smooth((q-.746)/.127))
  if(light>0)halo(c,x,y+unit*.447,unit*.69,unit*.073,color[4],.64*light)
  c.globalAlpha=1
}
function prologue(c,w,center,unit,q,color){
  if(q<.279)drawHeart(c,w,center,unit,q,color)
  const flash=.65*Math.exp(-(((q-.242)/.031)**2))
  if(flash>.003){
    halo(c,w*.5,center,unit*1.25,unit*1.25,color[2],flash*.54)
    halo(c,w*.5,center,unit*.66,unit*.48,'fffadf',flash)
    for(let i=0;i<105;i++){
      const a=i*2.39996,r=unit*(.18+.37*Math.sin(i*543.1)**2)*smooth((q-.224)/.069)
      const x=Math.cos(a)*r,y=Math.sin(a)*r
      c.globalAlpha=flash*.61;c.strokeStyle=i%2?'#fff9e9':'#'+color[5]
      c.beginPath();c.moveTo(w*.5+x*.16,center+y*.16);c.lineTo(w*.5+x,center+y);c.stroke()
    }
  }
  if(q>.407 && q<.64){
    const t=smooth(((q-.236)/.764-.315)/.175)
    const x=w*.5+Math.sin(t*tau)*unit*.051,y=center-unit*(-.028+.528*t)
    const pulse=smooth((q-.407)/.07)*(1-smooth((q-.59)/.05))
    const r=unit*(.34-.12*t)
    halo(c,x,y,r,r,'ffba67',pulse*.43)
    halo(c,x,y,r*1.55,r*.012,'ffeda7',pulse*.7)
    flare(c,x,y,r*.32,color[5],pulse)
  }
  if(q>.572 && q<.874)kindle(c,w*.5,center,unit,q,color)
  if(q>.809){
    const f=clamp((q-.809)/.191),opacity=Math.sin(f*Math.PI)
    const y=center+unit*.45
    halo(c,w/2,y,unit*1.4,unit*.076,color[2],opacity*.64)
    for(let j=0;j<3;j++){
      const radius=unit*(.12+1.26*f-j*.10)
      if(radius<=0)continue
      c.strokeStyle='#'+color[j+2];c.globalAlpha=opacity*.62
      c.lineWidth=1.6-j*.39;c.beginPath()
      c.ellipse(w*.5,y,radius,radius*.125,0,0,tau);c.stroke()
    }
  }
  c.globalAlpha=1
}
// Fine luminous helix. Split each turn at the silhouette so the part behind
// the tree looks like a reflection, and send a moving highlight along it.
function ribbon(c,unit,x,center,angle,time,spread,intro,color){
  const visibility=(1-Math.min(1,spread*1.65))**2
  if(!visibility || intro<.764)return
  const head=clamp((intro-.764)/.177)
  const turns=5.65,phase=.52+angle*.74
  let lastX=x,lastY=center-.463*unit
  const count=Math.ceil(620*head)
  const lit=visibility*smooth(head/.07)
  // Stroke small connected sections in batches. Glints stay attached to
  // fixed positions on the ribbon, even while its head is advancing.
  for(let i=0;i<count;i+=12){
    c.beginPath()
    c.moveTo(lastX,lastY)
    let a,t
    for(let j=i+1;j<=Math.min(count,i+12);j++){
      t=Math.min(head,j/620)
      a=phase+turns*tau*t
      const r=.006+.461*t**1.08+.011*Math.sin(17*t)*t
      const z=Math.cos(a)*r,k=unit/(1-.13*z)
      lastX=x+Math.sin(a)*r*k
      lastY=center-(.463-t*.897-.017*z)*k
      c.lineTo(lastX,lastY)
    }
    const glow=(Math.cos(a)+1)*.5
    const shine=Math.max(0,Math.sin(t*32+time*2.35))**16
    const lum=lit*(.16+.68*glow+.15*shine)
    c.globalAlpha=lum*.22;c.strokeStyle='#'+color[1];c.lineWidth=unit*.011;c.stroke()
    c.globalAlpha=lum;c.strokeStyle='#'+color[2];c.lineWidth=Math.max(1.25,unit*.0037);c.stroke()
    c.globalAlpha=lum*.94;c.strokeStyle='#fff7e5';c.lineWidth=Math.max(.6,unit*.0017);c.stroke()
    if(i%36===0 && glow>.35)flare(c,lastX,lastY,5+shine*14,color[2],lum)
  }
  const trail=lit*(1-smooth((intro-.93)/.041))
  if(trail>.001){
    halo(c,lastX,lastY,unit*.108,unit*.079,color[4],trail*.53)
    flare(c,lastX,lastY,unit*.036,color[5],trail)
  }
  c.globalAlpha=1
}
export function paintEffects(c,{w,h,time,dpr,theme,dt,unit,reduced,spread,center,intro,angle}){
  c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h)
  c.globalCompositeOperation='lighter'
  const color=palettes[theme]
  if(intro<1)prologue(c,w,center,unit,intro,color)
  ribbon(c,unit,w/2,center,angle,time,spread,intro,color)
  for(const [a,b,s,p,r] of dust){
    const x=a*w+Math.sin(time*.32+p)*17
    const y=((b*h+time*(3+s*14))%(h+50))-25
    const alpha=(.10+.90*smooth((intro-.55)/.38))*(.65+.35*Math.sin(time*(.5+r)+p))*(.34+s*.66)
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
    if(cycle<1.35 && intro>.78){
      const side=Math.floor(time/8.7)%2?1:-1
      const x=w*(.5+side*(.22+cycle*.24)),y=h*(.01+cycle*.25)
      const g=c.createLinearGradient(x,y,x-side*138,y-76)
      g.addColorStop(0,'#fffde7');g.addColorStop(1,'#'+color[2]+'00')
      c.globalAlpha=Math.sin(cycle/1.35*Math.PI)*.76;c.strokeStyle=g;c.lineWidth=1.3
      c.beginPath();c.moveTo(x,y);c.lineTo(x-side*138,y-76);c.stroke()
      flare(c,x,y,7,color[2],c.globalAlpha)
    }

    if(spread<.9 && intro>.85){
      const a=time*1.7,x=w*.5+Math.sin(a)*unit*.49,y=center+unit*(.45+Math.cos(a)*.073)
      flare(c,x,y,17,color[2],.85*(1-spread)*smooth((intro-.85)/.09))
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
    c.globalAlpha=smooth(t/.094)*(1-t/p.end)**1.35
    c.strokeStyle='#'+p.color;c.lineWidth=1.6;c.beginPath();c.moveTo(x,y)
    c.lineTo(x-(scale-reach)*p.vx*.19,y-(scale-reach)*p.vy*.19-6*t*scale);c.stroke()
    halo(c,x,y,8,8,p.color,c.globalAlpha*.57)
  }
  c.globalAlpha=1
}
