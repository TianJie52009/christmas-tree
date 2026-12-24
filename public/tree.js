// World coordinates use the height of the tree as one unit. The same points
// have a second home in the heart, so reversal never needs a particle reset.
export function randomSequence(state) {
  return () => ((state = Math.imul(state,1664525) + 1013904223 >>> 0) / 4294967296)
}

export const palettes = [
  ['bd296c','ff72b5','ffc4df','fff1f6','ffbf77','fff0ca'],
  ['b5440d','ff8726','ffcc6d','fff5d0','ff8471','fff1d9'],
  ['3746bb','579fff','91e6ff','f4fbff','ba8dff','eee9ff'],
  ['09614b','1db976','79f2b9','fffadc','ff523f','ffda85']
]
const tau = Math.PI*2
function constellation() {
  const rand=randomSequence(251225), diff=()=>rand()+rand()+rand()-1.5
  const points=[]
  // kind: dust, flares, diffused light, glass baubles, ground dust, ground glow
  function put(x,y,z,size,tone,strength,kind=0) {
    const seed=rand(), theta=rand()*tau
    let X,Y,Z
    if(kind<4 && rand() < (kind===3 ? .24 : .60)) {
      const shell=rand()<.55 ? .99+diff()*.055 : Math.sqrt(rand())
      X=.021*Math.pow(Math.sin(theta),3)*16*shell
      Y=.02*(13*Math.cos(theta)-5*Math.cos(2*theta)-2*Math.cos(3*theta)-Math.cos(4*theta))*shell+.047
      Z=diff()*.11*Math.sqrt(Math.max(.03,1-shell*.92))
    } else {
      const distance=.36+Math.pow(rand(),.72)*1.36
      X=Math.sin(theta)*distance
      Y=diff()*.64
      Z=Math.cos(theta)*distance
    }
    points.push(x,y,z,size,tone,strength,kind,seed,X,Y,Z)
  }
  function polar(a,r,y,...params) {put(Math.sin(a)*r,y,Math.cos(a)*r,...params)}
  // Each tier is a spray of tapered streamers. Keep the channels between
  // them dark so individual boughs remain visible even from a distance.
  for(let layer=0;layer<11;layer++){
    const t=(layer+1)/11, count=Math.round(10+12*t)
    const base=.454-.851*t
    for(let branch=0;branch<count;branch++){
      const a=tau*(branch+rand()*.24)/count+layer*2.4
      const reach=(.008+.381*t**1.13)*(.90+rand()*.15)
      const curl=.31+diff()*.47,dy=diff()*.028
      const flick=rand()*.039
      for(let j=0;j<11;j++){
        const bend=diff()*.32, height=diff()*.018
        const brightness=.49+rand()*.68
        for(let needle=0;needle<13+10*t;needle++){
          const u=(needle+rand())/(13+10*t), p=.12+.90*u
          const angle=a+curl*(1-p)+bend*p+diff()*.057
          const radius=reach*(p+diff()*.038)
          const y=base+dy+(.046+t*.045)*(1-p**1.5)+height*p+diff()*.012+flick*p**7
          const l=rand(),tone=l>.968?5:l>.84?3:l>.47?2:1
          const fade=(.38+.82*Math.sin(Math.PI*u*.84))*brightness
          polar(angle,radius,y,1.02+rand()**4*3.36,tone,fade,l>.998?1:0)
          if(needle%8===0 && j%2===0)polar(angle,radius,y,13+rand()*20,1,fade*.102,2)
        }
      }
      if(rand()>.40)polar(a,reach,base+dy+flick,7+rand()*12,3,.85,1)
    }
  }
  // Loose snow and long silver-pink streamers between the branches.
  for(let i=0;i<6800;i++){
    const t=rand()**.73, a=t*tau*7.85+diff()*.92
    const r=(.013+t*.356)*(1+diff()*.18)
    polar(a,r,.448-.841*t+diff()*.025,1+rand()**4*3,rand()>.76?3:2,.42+rand()*.53)
  }
  const balls=[]
  for(let i=0;i<42;i++){
    const t=.14+.844*((i+.5)/42)**.77,a=i*2.39996+diff()*.35
    balls.push([a,.008+t*.354,.45-.836*t,4+(5+rand()*11)*(.5+t*.5),[4,0,5,0,1,4][i%6]])
  }
  for(const [a,r,y,size,hue] of balls)polar(a,r,y,size*2.9,hue,.09,2)
  // Elliptical lake of light underneath the tree.
  for(let i=0;i<6700;i++){
    const a=rand()*tau, ring=i<2300
    const r=ring?(i%3===1?.497:.46)+diff()*.006:rand()**.8*.82
    polar(a,r,-.442+diff()*(ring?.003:.024),.8+rand()**3*3.5,i%4===0?5:2,ring?.67:.52*(1-r),4)
  }
  for(let i=0;i<420;i++) polar(rand()*tau,Math.sqrt(rand())*.44,-.447,25+rand()*71,i%4?1:4,.044,5)
  for (const b of balls) polar(...b,1,3)
  return new Float32Array(points)
}

const vertex=`
precision highp float;
attribute vec4 position;
attribute vec4 attr;
attribute vec3 heart;
uniform vec2 viewport;
uniform vec3 frame;
uniform vec3 motion;
uniform float opening;
uniform vec3 palette[6];
varying vec4 shade;
varying vec2 spec;
void main(){
  float time=motion.x, mixIn=motion.y, spin=motion.z;
  float kind=attr.z, seed=attr.w, phase=seed*743.0;
  bool base=kind>3.5;
  float f=smoothstep(0.0,1.0,clamp(mixIn*1.21-seed*.21,0.,1.));
  float burst=sin(f*3.14159);
  vec3 p=position.xyz;
  float angle=spin+(base?time*.055:0.)+burst*(seed*1.8+.4);
  p.xz=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*p.xz;
  vec3 dest=heart;
  float sway=sin(time*.46)*.32+frame.z;
  dest.xz=mat2(cos(sway),-sin(sway),sin(sway),cos(sway))*dest.xz;
  dest*=1.+.023*pow(max(0.,sin(time*3.77)),6.);
  if(!base){
    p=mix(p,dest,f)+burst*vec3(sin(phase)*.28,cos(phase*2.)*.26,seed*.58);
    p.y+=.003*sin(phase+time*1.3)+f*.01*sin(phase+time);
  }
  float reveal=1., ignition=0., approach=0.;
  if(opening<1.){
    float q=(opening-.236)/.764;
    float depth=clamp((.465-position.y)/.905,0.,1.);
    if(base){
      float contact=smoothstep(.674,.802,opening);
      reveal=contact;
      p.xz*=.06+.94*contact;
      ignition=sin(contact*3.14159);
    }else if(opening<.597){
      // Follow the comet trail into the wings and the rising star.
      // Left and right halves of the heart fold out into the matching wing.
      float side=step(.5,seed);
      float signX=side*2.-1.;
      float u=fract(seed*2.);
      float d=fract(seed*257.137);
      float noise=fract(seed*1937.49);
      float theta=3.14159265+seed*6.2831853;
      float sy=13.*cos(theta)-5.*cos(2.*theta)-2.*cos(3.*theta)-cos(4.*theta);
      vec3 trace=vec3(.337*pow(abs(sin(theta)),3.)*signX,sy*.021-.073,sin(theta)*.21);
      trace.xy/=1.-trace.z*.38;
      trace+=vec3(cos(phase),sin(phase),noise-.5)*(.006+d*.01);
      float openWing=smoothstep(-.036+.038*d,.113+.024*noise,q);
      float span=.008+.536*u;
      float feather=floor(noise*19.)/19.;
      float flap=.29+.45*sin(34.*q-1.96);
      vec3 wings=vec3(signX*span,flap*span-.2+.115*sin(10.*span+.7+q*16.)+
        (.23+.09*u)*(feather-.5)+.023*sin(phase),.27*(d-.5)+.15*sin(8.*span+q*20.));
      wings.y+=span*span*.31;
      wings.x*=.89+.10*sin(27.*q);
      float exhale=sin(openWing*3.14159265);
      vec3 stream=mix(trace,wings,openWing);
      stream+=exhale*vec3(signX*(.065+.08*d),.11*cos(phase),.35*(noise-.4));
      // Curl the leading edge inward, retaining the lateral velocity.
      float pull=smoothstep(.123+.052*u+.022*d,.304+.051*noise,q);
      float arc=sin(pull*3.14159265);
      stream+=arc*vec3(.13*signX,.28*(.48-u),.16*cos(phase));
      float lift=smoothstep(.315,.49,q);
      float edge=floor(seed*10.);
      float angleA=edge*.62831853, angleB=angleA+.62831853;
      float odd=mod(edge,2.);
      vec2 A=vec2(sin(angleA),cos(angleA))*mix(1.,.445,odd);
      vec2 B=vec2(sin(angleB),cos(angleB))*mix(.445,1.,odd);
      vec2 outline=mix(A,B,fract(seed*10.));
      float skin=noise<.58?1.+.043*sin(phase):sqrt(d);
      vec3 star=vec3(outline*skin,(1.-skin)*.55+cos(phase)*.045);
      float yaw=(1.-smoothstep(.16,.345,q))*1.32+sin(lift*3.14159)*.65;
      star.xz=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*star.xz;
      star*=mix(.294,.039,lift);
      star.y+=mix(-.028,.50,lift);
      star.x+=sin(lift*6.28318)*.051;
      vec3 gathered=mix(stream,star,pull);
      // The small star hands off to the crown. Branches grow in tree space,
      // with their own radial delay, independent of any garland or camera angle.
      approach=.36*openWing*(1.-pull);
      float energy=mix(.33,.225,pull)*(1.-.94*lift);
      float appear=smoothstep(.14+.064*seed,.174+.053*seed,opening);
      reveal=appear*energy*mix(.20,1.,openWing)*(1.-smoothstep(.565,.597,opening));
      ignition=.83*pull;
      p=gathered;
      if(kind==3.)reveal=0.;
    }else{
      float radius=length(position.xz);
      float reach=clamp(radius/(.032+.39*depth),0.,1.);
      float delay=.597+.095*depth+.013*seed;
      float age=opening-delay;
      float bud=smoothstep(0.,.031,age);
      float grow=smoothstep(0.,.081+.057*reach,age);
      float arc=sin(3.14159*grow);
      float free=1.-grow;
      // Unfurl from the central column with a tangential drift and a soft
      // upward flick at the tips. The final coordinates are the resting tree.
      float twist=free*(.85+.52*depth)+.13*arc*sin(phase);
      p.xz=mat2(cos(twist),-sin(twist),sin(twist),cos(twist))*p.xz;
      p.xz*=.16+.84*grow+.095*arc;
      p.xz+=free*vec2(cos(phase),sin(phase))*(.014+.022*depth);
      p.y+=free*(.076+.014*sin(phase*2.))+.046*reach*arc;
      float wave=age-.054*reach;
      float fire=smoothstep(.002,.037,wave)*(1.-smoothstep(.04,.102,wave));
      reveal=bud*(.09+.91*smoothstep(.07,.76,grow));
      // Keep the boughs readable when the crown is most densely packed.
      reveal*=.64+.36*grow;
      ignition=fire*.68;
      if(kind==2.)reveal*=.32+.68*grow;
      if(kind==3.)reveal=smoothstep(.075,.15,age);
    }
  }
  float k=1./max(.26,1.-p.z*(.16+approach*.67));
  vec2 screen=vec2(p.x,p.y-.027*p.z)*frame.x*k;
  gl_Position=vec4(2.*(screen+vec2(0.,frame.y))/viewport,-.34*p.z,1.);
  float flash=.5+.5*sin(time*(1.3+seed*2.)+phase);
  float fade=base?1.-.92*f:1.;
  float size=position.w;
  float light=attr.y;
  size*=mix(1.,1.7,approach);
  if(kind<1.5 || kind==4.){
    light*=.55+.7*flash+1.25*pow(flash,18.);
    size*=.85+.26*flash;
    if(kind==1.)size*=.55+1.4*pow(flash,5.);
    size*=1.-f*.18;
  }
  float front=smoothstep(-.29,.12,p.z);
  if(!base) light*=mix(.29+.8*front,.84+.15*front,f);
  if(kind==3.){size*=1.-.52*f;light=.34+.7*front;fade*=.14+.86*front;}
  if(base && kind==5.)light*=1.4;
  float px=size*frame.x/620.*k;
  gl_PointSize=max(1.35,px);
  float a=reveal*fade*min(1.,px/1.35);
  vec3 col=palette[0];
  for(int i=1;i<6;i++){if(float(i)==attr.x)col=palette[i];}
  col=mix(col,palette[5],ignition*.84);
  if(approach>.0 && seed>.5)col=mix(col,vec3(.49,.84,1.),approach*2.6);
  shade=vec4(col*light*(1.+ignition*.52),a);
  spec=vec2(kind,seed);
}`

const fragment=`
precision mediump float;
varying vec4 shade;
varying vec2 spec;
void main(){
  vec2 uv=gl_PointCoord*2.-1.;
  float d=length(uv);
  if(d>1.)discard;
  vec3 color=shade.rgb;
  float alpha=shade.a;
  if(spec.x==3.){
    vec3 n=vec3(uv,sqrt(max(0.,1.-d*d)));
    float h=max(0.,dot(n,normalize(vec3(-.46,-.58,.71))));
    float rim=pow(d,5.);
    color=color*(.28+.94*h+.56*rim+.42*smoothstep(.1,.84,uv.y))+
      vec3(1.,.91,.78)*(pow(h,55.)*1.6+.39*pow(h,10.)+.48*rim);
    color+=vec3(.96,.75,.58)*(1.-smoothstep(.0,.073,length(uv-vec2(.35,-.36))));
    alpha*=1.-smoothstep(.89,1.,d);
  }else if(spec.x==1.){
    vec2 p=abs(uv);
    float ray=pow(max(0.,1.-sqrt(p.x*p.y)*6.),2.)*(1.-d);
    color*=2.*exp(-d*8.)+1.75*ray+.14*pow(1.-d,2.);
  }else if(spec.x==2. || spec.x==5.){
    color*=pow(1.-d,2.7);
  }else{
    color*=exp(-5.8*d*d)+.12*(1.-d);
  }
  gl_FragColor=vec4(color,alpha);
}`

export function makeTree(canvas){
  const data=constellation()
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:true})
  if(!gl)return fallback(canvas,data)
  const program=gl.createProgram()
  function compile(type,source){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,source);gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader)
  }
  compile(gl.VERTEX_SHADER,vertex);compile(gl.FRAGMENT_SHADER,fragment)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
  for(const [name,n,start] of [['position',4,0],['attr',4,4],['heart',3,8]]){
    const loc=gl.getAttribLocation(program,name)
    gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,44,start*4)
  }
  const loc=name=>gl.getUniformLocation(program,name)
  const vp=loc('viewport'),frame=loc('frame'),motion=loc('motion'),opening=loc('opening'),palette=loc('palette[0]')
  gl.enable(gl.BLEND)
  canvas.style.mixBlendMode='screen'
  const count=data.length/11
  const colors=palettes.map(p=>new Float32Array(p.flatMap(c=>c.match(/../g).map(n=>parseInt(n,16)/255))))
  return ({time,intro,spread,angle,turn,unit,center,dpr,theme})=>{
    const {width:w,height:h}=canvas
    gl.viewport(0,0,w,h)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    if(intro<.138)return
    gl.uniform2f(vp,w,h)
    gl.uniform3f(frame,unit*dpr,h/2-center*dpr,turn)
    gl.uniform3f(motion,time,spread,angle)
    gl.uniform1f(opening,intro)
    gl.uniform3fv(palette,colors[theme])
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE)
    gl.drawArrays(gl.POINTS,0,count-42)
    gl.enable(gl.DEPTH_TEST)
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
    gl.drawArrays(gl.POINTS,count-42,42)
    gl.disable(gl.DEPTH_TEST)
  }
}

// A lighter path for browsers with hardware acceleration turned off.
function fallback(canvas,data){
  const ctx=canvas.getContext('2d')
  const sprites=palettes.map(p=>p.map(hex=>{
    const c=document.createElement('canvas');c.width=c.height=32
    const t=c.getContext('2d'),g=t.createRadialGradient(16,16,0,16,16,16)
    g.addColorStop(0,'#'+hex);g.addColorStop(.3,'#'+hex+'99');g.addColorStop(1,'#'+hex+'00')
    t.fillStyle=g;t.fillRect(0,0,32,32)
    return c
  }))
  return ({time,intro,spread:f,angle,unit,center,dpr,theme})=>{
    const c=Math.cos(angle),s=Math.sin(angle)
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.globalCompositeOperation='lighter'
    const opening=intro
    intro=Math.max(0,(intro-.236)/.764)
    if(intro>0 && intro<.49){
      const blend=Math.min(1,Math.max(0,(intro-.15)/.16))
      const v=Math.min(1,Math.max(0,(intro-.315)/.175)),lift=v*v*(3-2*v)
      const scale=unit*dpr
      for(let i=0;i<data.length;i+=66){
        const seed=data[i+7],u=seed*7%1,w=seed*327%1
        const side=seed>.5?1:-1
        const a=Math.floor(10*seed)*Math.PI/5,t=10*seed%1
        const odd=Math.floor(10*seed)%2
        const r=(.29-.25*lift)*(.87+.17*w)
        const ra=r*(1-t)*(odd?.44:1),rb=r*t*(odd?1:.44)
        const x=Math.sin(a)*ra+Math.sin(a+Math.PI/5)*rb
        const y=Math.cos(a)*ra+Math.cos(a+Math.PI/5)*rb
        const wing=.25*u+.08*Math.sin(u*4+intro*29)+.15*w-.21
        const dx=(1-blend)*side*u*.47+blend*x+.051*Math.sin(lift*tau)
        const dy=(1-blend)*wing+blend*y-.028*blend+.528*lift
        ctx.globalAlpha=Math.sin(Math.PI*intro/.49)*.42
        ctx.drawImage(sprites[theme][side<0?2:5],canvas.width/2+dx*scale,dpr*center-dy*scale,3*dpr,3*dpr)
      }
    }
    for(let i=0;i<data.length;i+=22){
      const kind=data[i+6], t=kind>=4?0:f
      const depth=Math.max(0,Math.min(1,(.465-data[i+1])/.905))
      const age=opening-.597-.095*depth-.013*data[i+7]
      if(kind<4 && age<=0)continue
      const reach=opening===1?0:Math.min(1,Math.hypot(data[i],data[i+2])/(.032+.39*depth))
      const v=Math.min(1,Math.max(0,kind>=4?(opening-.674)/.128:age/(.081+.057*reach)))
      const rise=v*v*(3-2*v)
      if(!rise)continue
      const arc=rise===1?0:Math.sin(Math.PI*rise)
      const size=kind>=4?.06+.94*rise:.16+.84*rise+.095*arc
      const twist=kind>=4?0:(1-rise)*(.85+.52*depth)
      const co=twist?Math.cos(angle+twist):c,si=twist?Math.sin(angle+twist):s
      const x=(data[i]*co+data[i+2]*si)*size*(1-t)+data[i+8]*t
      const y=data[i+1]*(1-t)+data[i+9]*t+(kind>=4?0:(1-rise)*.076+.046*reach*arc)
      const z=(data[i+2]*co-data[i]*si)*size*(1-t)+data[i+10]*t
      const k=dpr*unit/(1-z*.16), a=Math.max(1.4,k*data[i+3]/440)
      ctx.globalAlpha=rise*Math.min(1,data[i+5]*(kind>=4?1-f:.78+.22*Math.sin(time*2+data[i+7]*500)))
      ctx.drawImage(sprites[theme][data[i+4]],canvas.width/2+x*k-a/2,center*dpr-y*k-a/2,a,a)
    }
  }
}
