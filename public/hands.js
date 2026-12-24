const clamp=x=>Math.max(0,Math.min(1,x))
const sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z})
const length=v=>Math.hypot(v.x,v.y,v.z)
const distance=(a,b)=>length(sub(a,b))
const range=(value,start,end)=>clamp((value-start)/(end-start))

// Local hand geometry is independent of the hand's position in the video.
// The preview alone is mirrored. Positive facing means the back of the hand.
function measurePose(result,index,aspect){
  const screen=result.landmarks[index],hand=result.handedness[index]?.[0]
  if(!screen || !hand || hand.score<.60)return null
  const p=result.worldLandmarks?.[index]??screen.map(v=>({x:v.x,y:v.y/aspect,z:v.z??0}))
  // Fit the knuckle line using both pairs, independent of curled fingertips.
  const across={},up={}
  for(const axis of ['x','y','z']){
    across[axis]=p[17][axis]-p[5][axis]+(p[13][axis]-p[9][axis])/3
    up[axis]=(p[5][axis]+p[9][axis]+p[13][axis]+p[17][axis])/4-p[0][axis]
  }
  const normal={
    x:up.y*across.z-up.z*across.y,
    y:up.z*across.x-up.x*across.z,
    z:up.x*across.y-up.y*across.x
  }
  const size=length(normal),palm=length(up)
  if(size<1e-6 || palm<1e-4)return null
  const facing=normal.z/size*(hand.categoryName==='Right'?1:-1)
  const tilt=range(facing,.12,.97)
  const spin=tilt*tilt*(2-tilt)
  const palmForward=facing<=-.22
  // Edge-on poses keep the current shape. Both faces accept the same finger poses.
  if(!palmForward && facing<.12)return {mode:'hold',spin:0}
  // Relaxed, parallel fingers should count as an open palm. The gap between
  // the two thresholds holds the last shape while the fingers move.
  const fingers=[5,9,13,17].map(i=>{
    const bones=distance(p[i],p[i+1])+distance(p[i+1],p[i+2])+distance(p[i+2],p[i+3])
    const reach=distance(p[0],p[i+3])-distance(p[0],p[i])
    return range(reach/Math.max(bones,1e-6),-.045,.92)
  })
  const extension=fingers.reduce((a,b)=>a+b,0)/4
  // Two straight fingers alone can exceed the mean extension threshold.
  // Require a third finger for spread, and a widening gap for the V sign.
  const extended=fingers.filter(v=>v>=.42).length
  const [indexFinger,middle,ring,little]=fingers
  const victory=indexFinger>.60 && middle>.60 && ring<.34 && little<.34 &&
    distance(p[8],p[12])-distance(p[5],p[9])>.12*palm
  const mode=victory?'victory':extension<=.20?'fist':extended>=3 && extension>=.42?'open':'hold'
  const pinch=distance(p[4],p[8])/palm
  return {mode,spin,pinch,canWish:palmForward && fingers[1]+fingers[2]+fingers[3]>1.68}
}

export function measureHand(result,aspect=4/3){
  let pose=null,spin=0,priority=-1
  // A detector may reorder hands between frames. Combine the two controls
  // independently so swapping the hands never swaps their roles.
  for(let i=0;i<result.landmarks.length;i++){
    const hand=measurePose(result,i,aspect)
    if(!hand)continue
    spin=Math.max(spin,hand.spin)
    const rank=hand.mode==='victory'?4:hand.mode==='fist'?3:hand.canWish && hand.pinch<.43?2:hand.mode==='open'?1:0
    if(rank>priority){pose=hand;priority=rank}
  }
  return pose && {...pose,spin}
}

export function gestureFilter(){
  let mode='',last=-Infinity,pinchAt=null,pinched=false
  let victoryAt=null,replayed=false,releasedAt=null
  let older=0,previous=0,estimate=0,spin=0,moving=false
  function speed(raw,dt){
    if(!Number.isFinite(dt)){
      older=previous=estimate=spin=raw
      moving=false
      return
    }
    // Median of three rejects a single bad wrist normal. Follow deliberate
    // turns quickly and lock the actual speed once the wrist settles.
    const median=Math.max(Math.min(older,previous),Math.min(raw,Math.max(older,previous)))
    older=previous;previous=raw
    const error=median-estimate
    const rate=5+16*range(Math.abs(error),.045,.23)
    estimate+=error*(1-Math.exp(-rate*Math.min(dt,125)/1000))
    if((median===0 && estimate<.036)||(median===1 && estimate>.964)){
      spin=estimate=median
      moving=false
    }else if(moving || Math.abs(estimate-spin)>.042){
      spin=estimate
      moving=Math.abs(median-estimate)>.016
    }
  }
  return (sample,now)=>{
    if(!sample){
      last=-Infinity;mode='';pinchAt=null;pinched=false
      victoryAt=null;replayed=false;releasedAt=null
      return null
    }
    const dt=now-last
    last=now
    speed(sample.spin,dt)
    if(sample.mode==='victory'){
      mode='victory'
      pinchAt=null;pinched=false;releasedAt=null
      victoryAt??=now
      const replay=!replayed && now-victoryAt>=350
      if(replay)replayed=true
      return {mode,spin,replay}
    }
    victoryAt=null
    if(replayed){
      releasedAt??=now
      if(now-releasedAt<220)return {mode:'hold',spin}
      replayed=false
    }
    if(sample.canWish && sample.pinch<(pinchAt===null ? .29 : .43)){
      mode='pinch'
      pinchAt??=now
      const wish=!pinched && now-pinchAt>=120
      if(wish)pinched=true
      return {mode,spin,wish}
    }
    pinchAt=null;pinched=false
    const confirmed=mode===sample.mode
    mode=sample.mode
    return {mode:confirmed?mode:'hold',spin}
  }
}
export function handControl({toast,control,celebrate}){
  const button=document.getElementById('gesture'),preview=document.getElementById('tracking')
  const video=preview.querySelector('video'),label=document.getElementById('pose')
  const ctx=document.getElementById('skeleton').getContext('2d')
  let generation=0,active=false,frame=0,session,timer
  // The page owns the detector. Each camera session only owns its stream,
  // gesture filter and callbacks. A late frame must stay with its old session.
  let worker,detector,controller,modelTimer,pending,ready=false,status=''
  function unload(){
    clearTimeout(modelTimer)
    controller?.abort();controller=null
    worker?.terminate();worker=null
    detector?.close();detector=null
    pending=null;ready=false
  }
  function modelError(message){
    unload()
    session?.fail(message)
  }
  function progress(message){
    status=message
    if(session){
      clearTimeout(timer)
      label.textContent=message
    }
    clearTimeout(modelTimer)
    modelTimer=setTimeout(()=>modelError('手势载入超时'),35000)
  }
  function modelReady(){
    clearTimeout(modelTimer)
    ready=true
    session?.loaded()
  }
  async function localDetector(){
    unload()
    controller=new AbortController()
    const {signal}=controller
    progress('准备兼容模式')
    try{
      const {createDetector}=await import('./gesture-model.js')
      if(signal.aborted)return
      const instance=await createDetector(message=>{if(!signal.aborted)progress(message)},signal)
      if(signal.aborted){instance.close();return}
      detector=instance
      modelReady()
    }catch(e){
      if(!signal.aborted)modelError(e.message?.startsWith('缺少')?e.message:'模型初始化失败')
    }
  }
  function preload(){
    if(ready || worker || controller || !navigator.mediaDevices?.getUserMedia)return
    if(!window.Worker||!window.OffscreenCanvas||!window.createImageBitmap)return localDetector()
    progress('启动识别线程')
    try{
      const task=worker=new Worker(new URL('./gesture-worker.js',import.meta.url))
      task.onerror=e=>{
        e.preventDefault()
        if(worker===task)localDetector()
      }
      task.onmessage=({data})=>{
        if(worker!==task)return
        if(data.error){localDetector();return}
        if(data.message){progress(data.message);return}
        if(data.ready){modelReady();return}
        const owner=pending
        pending=null
        if(owner && owner===session)owner.receive(data)
      }
      task.postMessage({})
    }catch{localDetector()}
  }
  const edges=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]]
  function stop(){
    control(null)
    label.style.removeProperty('--level')
    active=false;generation++;cancelAnimationFrame(frame)
    clearTimeout(timer)
    session=null
    video.pause()
    video.srcObject?.getTracks().forEach(t=>t.stop())
    video.srcObject=null;preview.hidden=true
    ctx.clearRect(0,0,320,240)
    button.setAttribute('aria-label','开启手势控制')
    button.setAttribute('aria-pressed','false')
    button.removeAttribute('aria-busy')
  }
  function overlay(hands){
    ctx.clearRect(0,0,320,240)
    if(!hands)return
    ctx.strokeStyle='#ffdfad';ctx.lineWidth=3;ctx.fillStyle='white'
    for(const p of hands){
      for(const path of edges){
        ctx.beginPath()
        for(const i of path)ctx.lineTo(p[i].x*320,p[i].y*240)
        ctx.stroke()
      }
      for(const q of p){ctx.beginPath();ctx.arc(q.x*320,q.y*240,4,0,2*Math.PI);ctx.fill()}
    }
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
    const filter=gestureFilter()
    let lastTime=0,missingSince=null,lastVideo=-1,lastWish=-Infinity,tracking=false
    function release(){
      if(!tracking)return
      tracking=false
      filter(null)
      control(null)
      overlay(null)
      label.style.removeProperty('--level')
      label.textContent='请将手掌放进画面'
    }
    function process(result,now){
      const pose=measureHand(result,video.videoWidth/video.videoHeight||4/3)
      if(!pose){
        missingSince??=now
        return
      }
      missingSince=null
      const signal=filter(pose,now)
      tracking=true
      overlay(result.landmarks)
      const {mode,spin}=signal
      control(signal)
      const action=mode==='open'?'散开':mode==='fist'?'聚合':mode==='pinch'?'许愿':mode==='victory'?'比耶':''
      const speed=spin>0?'转速 '+Math.round(spin*100)+'%':''
      const text=[action,speed].filter(Boolean).join(' · ')||'保持姿态'
      if(label.textContent!==text)label.textContent=text
      label.style.setProperty('--level',spin)
      if(signal.wish && now-lastWish>1800){celebrate();lastWish=now}
    }
    let seenFrame=false,requestedAt=0
    const current=()=>generation===id
    function fail(reason){
      if(!current())return
      stop()
      toast(reason+'，点手掌重试')
    }
    function stage(message,ms=35000){
      if(!current())return
      clearTimeout(timer)
      label.textContent=message
      timer=setTimeout(()=>{
        if(!current())return
        // A stalled first frame must not keep the next session waiting.
        if(session && pending)unload()
        fail(message+'超时')
      },ms)
    }
    function loaded(){
      if(!current())return
      seenFrame=false
      stage('等待摄像头画面',12000)
    }
    function receive(result){
      if(!current())return
      if(!seenFrame){
        seenFrame=true
        clearTimeout(timer)
        button.removeAttribute('aria-busy')
        label.textContent='请将手掌放进画面'
      }
      process(result,performance.now())
    }
    function loop(now){
      if(!current())return
      try{
        if(ready && !pending && now-lastTime>50 && video.readyState>=2 && video.currentTime!==lastVideo){
          lastTime=now;lastVideo=video.currentTime
          if(!seenFrame)stage('识别首帧',16000)
          if(worker){
            pending=session;requestedAt=now
            const task=worker
            createImageBitmap(video).then(bitmap=>{
              if(!current()||worker!==task){
                if(worker===task)pending=null
                bitmap.close()
                return
              }
              task.postMessage({bitmap,time:now},[bitmap])
            }).catch(()=>{
              if(worker!==task)return
              pending=null
              if(current())localDetector()
            })
          }else receive(detector.detectForVideo(video,now))
        }
        // A slow inference is still a frame in flight. Only release on a
        // missing hand or a camera that has stopped delivering frames.
        if((missingSince!==null && now-missingSince>170)||(!pending && now-lastTime>450))release()
        if(ready && seenFrame && pending && now-requestedAt>7000){
          modelError('手势识别中断');return
        }
        if(ready && seenFrame && now-lastTime>10000){fail('摄像头画面中断');return}
        frame=requestAnimationFrame(loop)
      }catch{modelError('手势识别中断')}
    }
    try{
      preload()
      stage('等待摄像头授权',30000)
      const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:480},height:{ideal:360},facingMode:'user'},audio:false})
      if(!current()){stream.getTracks().forEach(t=>t.stop());return}
      stream.getVideoTracks()[0].onended=()=>fail('摄像头已断开')
      video.muted=true;video.playsInline=true;video.srcObject=stream;preview.hidden=false
      // Some mobile browsers deliver frames before the play promise resolves.
      // Start inference as soon as the first usable video frame arrives.
      video.play().catch(()=>fail('摄像头预览失败'))
      clearTimeout(timer)
      session={fail,receive,loaded}
      if(ready)loaded()
      else{
        preload()
        label.textContent=status
      }
      frame=requestAnimationFrame(loop)
    }catch(error){
      if(!current())return
      stop()
      toast(error.name==='NotAllowedError'?'未获摄像头权限，仍可点按和拖动':error.name==='NotFoundError'?'未找到摄像头，仍可点按和拖动':'摄像头未能开启，点手掌重试')
    }
  }
  function dispose(){stop();unload()}
  return {toggle,stop,preload,dispose}
}
