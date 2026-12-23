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
  // Release each tier from a rotating plume just behind the rising spark.
  float reveal=1., ignition=0.;
  if(opening<1.){
    float layer=clamp((position.y+.45)/.92,0.,1.);
    float age=opening-.65*layer-.065*seed;
    if(base){
      reveal=smoothstep(0.,.15,opening);
      p.xz*=.24+.76*smoothstep(0.,.19,opening);
    }else{
      float settle=smoothstep(.012,.282,age);
      float trail=1.-settle;
      float orbit=spin+(1.-layer)*28.15+.35-trail*2.65+sin(phase)*trail*.61;
      float radius=(.036+.43*(1.-layer))*(1.+trail*(seed-.33)*1.08);
      vec3 plume=vec3(radius*sin(orbit),position.y-.14*trail+.08*sin(phase)*trail,radius*cos(orbit));
      p=mix(plume,p,settle);
      reveal=smoothstep(-.018,.095,age);
      if(kind==3.)reveal*=settle*settle;
      ignition=reveal*trail;
    }
  }
  float k=1./(1.-p.z*.16);
  vec2 screen=vec2(p.x,p.y-.027*p.z)*frame.x*k;
  gl_Position=vec4(2.*(screen+vec2(0.,frame.y))/viewport,-.34*p.z,1.);
  float flash=.5+.5*sin(time*(1.3+seed*2.)+phase);
  float fade=base?1.-.92*f:1.;
  float size=position.w;
  float light=attr.y;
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
  col=mix(col,palette[5],ignition*.8);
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
    for(let i=0;i<data.length;i+=22){
      const kind=data[i+6], t=kind>=4?0:f
      const layer=kind>=4 ? 0 : Math.max(0,Math.min(1,(data[i+1]+.45)/.92))
      const rise=Math.max(0,Math.min(1,(intro-.65*layer-.065*data[i+7])/.27))
      if(!rise)continue
      const x=(data[i]*c+data[i+2]*s)*(1-t)+data[i+8]*t+(1-rise)*.26*Math.sin(layer*28+intro*12)
      const y=data[i+1]*(1-t)+data[i+9]*t-.15*(1-rise)
      const z=(data[i+2]*c-data[i]*s)*(1-t)+data[i+10]*t
      const k=dpr*unit/(1-z*.16), a=Math.max(1.4,k*data[i+3]/440)
      ctx.globalAlpha=rise*Math.min(1,data[i+5]*(kind>=4?1-f:.78+.22*Math.sin(time*2+data[i+7]*500)))
      ctx.drawImage(sprites[theme][data[i+4]],canvas.width/2+x*k-a/2,center*dpr-y*k-a/2,a,a)
    }
  }
}
