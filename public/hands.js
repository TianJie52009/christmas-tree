const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export function poseOf(p,hand){
  const palm=distance(p[0],p[9])
  if(palm<.025)return ''
  // Use the native detector coordinates. Only the preview is mirrored in CSS.
  // The signed wrist/index/pinky triangle survives in-plane hand rotation.
  if(hand && hand.score>=.65){
    const [w,i,l]=[p[0],p[5],p[17]]
    const area=(i.x-w.x)*(l.y-w.y)-(l.x-w.x)*(i.y-w.y)
    const facing=area/(palm*palm)*(hand.categoryName==='Right'?1:-1)
    if(facing>.27)return '手背快转'
    if(Math.abs(facing)<.17)return '移动'
  }
  const extended=[8,12,16,20].filter(i=>distance(p[i],p[0])>distance(p[i-2],p[0])*1.17).length
  if(distance(p[4],p[8])<palm*.33 && extended>=2)return '捏合'
  if(extended>=3)return '张掌'
  if(extended===0)return '握拳'
  return '移动'
}
export function handControl({toast,scatter,rotate,spin,celebrate}){
  const button=document.getElementById('gesture'),preview=document.getElementById('tracking')
  const video=preview.querySelector('video'),label=document.getElementById('pose')
  const ctx=document.getElementById('skeleton').getContext('2d')
  let generation=0,active=false,frame=0,model=null,modelPromise=null
  const edges=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]]
  function stop(){
    spin(false)
    active=false;generation++;cancelAnimationFrame(frame)
    video.srcObject?.getTracks().forEach(t=>t.stop())
    video.srcObject=null;preview.hidden=true
    ctx.clearRect(0,0,320,240)
    button.setAttribute('aria-label','开启手势控制')
    button.setAttribute('aria-pressed','false')
    button.removeAttribute('aria-busy')
  }
  async function load(){
    const {FilesetResolver,HandLandmarker}=await import('./vision/vision_bundle.mjs')
    const base=new URL('./vision',import.meta.url).href
    const files=await FilesetResolver.forVisionTasks(base)
    return HandLandmarker.createFromOptions(files,{
      baseOptions:{modelAssetPath:base+'/hand_landmarker.task'},
      runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.56,minTrackingConfidence:.55
    })
  }
  function overlay(p){
    ctx.clearRect(0,0,320,240)
    if(!p)return
    ctx.strokeStyle='#ffdfad';ctx.lineWidth=3;ctx.fillStyle='white'
    for(const path of edges){
      ctx.beginPath()
      for(const i of path)ctx.lineTo(p[i].x*320,p[i].y*240)
      ctx.stroke()
    }
    for(const q of p){ctx.beginPath();ctx.arc(q.x*320,q.y*240,4,0,2*Math.PI);ctx.fill()}
  }
  async function toggle(){
    if(active){stop();toast('手势已关闭');return}
    if(!navigator.mediaDevices?.getUserMedia){toast('请通过 HTTPS 或本机预览开启摄像头');return}
    active=true
    const id=++generation
    button.setAttribute('aria-busy','true')
    button.setAttribute('aria-pressed','true')
    button.setAttribute('aria-label','关闭手势控制')
    toast('正在开启手势，仅在本机识别')
    let previous='',stable=0,lastPose='',lastX=null,lastTime=0,lastVideo=-1,lastWish=-Infinity
    function process(result,now){
      const p=result.landmarks[0]
      overlay(p)
      const pose=p?poseOf(p,result.handedness[0]?.[0]):''
      stable=pose===previous?stable+1:1
      previous=pose
      if(!pose){spin(false);label.textContent='请将手掌放进画面';lastX=null;lastPose='';return}
      const x=p[9].x
      if(pose!=='手背快转' && lastX!==null && Math.abs(x-lastX)<.18)rotate((lastX-x)*6)
      lastX=x
      if(stable<3||lastPose===pose)return
      spin(pose==='手背快转')
      lastPose=pose
      label.textContent=pose
      if(pose==='张掌')scatter(1)
      if(pose==='握拳')scatter(0)
      if(pose==='捏合' && now-lastWish>1800){celebrate();lastWish=now}
    }
    function loop(now){
      if(generation!==id)return
      try{
        if(now-lastTime>66 && video.readyState>=2 && video.currentTime!==lastVideo){
          lastTime=now;lastVideo=video.currentTime
          process(model.detectForVideo(video,now),now)
        }
        if(now-lastTime>350 && lastPose){spin(false);lastPose='';stable=0;lastX=null}
        frame=requestAnimationFrame(loop)
      }catch{stop();toast('手势识别中断，点手掌重试')}
    }
    try{
      const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:480},height:{ideal:360},facingMode:'user'},audio:false})
      if(id!==generation){stream.getTracks().forEach(t=>t.stop());return}
      stream.getVideoTracks()[0].onended=()=>{if(id===generation){stop();toast('摄像头已断开')}}
      video.srcObject=stream;preview.hidden=false;label.textContent='正在载入手势…'
      // Start model download and camera warmup together after consent.
      modelPromise??=load().catch(err=>{modelPromise=null;throw err})
      const [,ready]=await Promise.all([video.play(),modelPromise])
      if(id!==generation)return
      model=ready
      button.removeAttribute('aria-busy')
      frame=requestAnimationFrame(loop)
    }catch(error){
      if(id!==generation)return
      stop()
      toast(error.name==='NotAllowedError'?'未获摄像头权限，仍可点按和拖动':error.name==='NotFoundError'?'未找到摄像头，仍可点按和拖动':'手势加载失败，点手掌重试')
    }
  }
  return {toggle,stop}
}
