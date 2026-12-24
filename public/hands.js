const clamp=x=>Math.max(0,Math.min(1,x))
const sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z})
const length=v=>Math.hypot(v.x,v.y,v.z)
const distance=(a,b)=>length(sub(a,b))
const range=(value,start,end)=>clamp((value-start)/(end-start))

// Local hand geometry is independent of the hand's position in the video.
// The preview alone is mirrored. Positive facing means the back of the hand.
export function measureHand(result,aspect=4/3){
  const screen=result.landmarks[0],hand=result.handedness[0]?.[0]
  if(!screen || !hand || hand.score<.60)return null
  const p=result.worldLandmarks?.[0]??screen.map(v=>({x:v.x,y:v.y/aspect,z:v.z??0}))
  const across=sub(p[17],p[5]),up=sub(p[9],p[0])
  const normal={
    x:up.y*across.z-up.z*across.y,
    y:up.z*across.x-up.x*across.z,
    z:up.x*across.y-up.y*across.x
  }
  const size=length(normal),palm=length(up)
  if(size<1e-6 || palm<1e-4)return null
  const facing=normal.z/size*(hand.categoryName==='Right'?1:-1)
  if(facing>.12){
    const tilt=range(facing,.12,.97)
    return {mode:'spin',value:tilt*tilt*(2-tilt)}
  }
  // Keep the current shape while the wrist passes through edge-on.
  if(facing>-.22)return {mode:'hold',value:0}
  // Relaxed, parallel fingers should count as an open palm. The gap between
  // the two thresholds holds the last shape while the fingers move.
  const fingers=[5,9,13,17].map(i=>{
    const bones=distance(p[i],p[i+1])+distance(p[i+1],p[i+2])+distance(p[i+2],p[i+3])
    const reach=distance(p[0],p[i+3])-distance(p[0],p[i])
    return range(reach/Math.max(bones,1e-6),-.045,.92)
  })
  const extension=fingers.reduce((a,b)=>a+b,0)/4
  const mode=extension>=.42?'open':extension<=.20?'fist':'hold'
  const pinch=distance(p[4],p[8])/palm
  return {mode,value:0,pinch,canWish:fingers[1]+fingers[2]+fingers[3]>1.68}
}

// Pinching takes priority. Confirm open and closed poses for two samples,
// but keep the speed control continuous when the back of the hand is visible.
export function gestureFilter(){
  let mode='',value=0,last=0,pinchAt=null,pinched=false
  return (sample,now)=>{
    if(!sample){
      mode='';pinchAt=null;pinched=false
      return null
    }
    if(sample.canWish && sample.pinch<(pinchAt===null ? .29 : .43)){
      mode='pinch'
      pinchAt??=now
      const wish=!pinched && now-pinchAt>=120
      if(wish)pinched=true
      return {mode:'pinch',value:0,wish}
    }
    pinchAt=null;pinched=false
    if(sample.mode!=='spin'){
      const confirmed=mode===sample.mode && now-last<=280
      mode=sample.mode;last=now
      return confirmed?sample:{mode:'hold',value:0}
    }
    const diff=Math.abs(sample.value-value)
    if(sample.mode!==mode || now-last>280)value=sample.value
    else if(diff>.014 || sample.value===0 || sample.value===1){
      const response=11+24*clamp(diff*3)
      value+=(sample.value-value)*(1-Math.exp(-response*(now-last)/1000))
      if(Math.abs(sample.value-value)<.009)value=sample.value
    }
    last=now;mode=sample.mode
    return {mode,value}
  }
}
export function handControl({toast,control,celebrate}){
  const button=document.getElementById('gesture'),preview=document.getElementById('tracking')
  const video=preview.querySelector('video'),label=document.getElementById('pose')
  const ctx=document.getElementById('skeleton').getContext('2d')
  let generation=0,active=false,frame=0,worker,detector,controller,timer
  const edges=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]]
  function stop(){
    control(null)
    label.style.removeProperty('--level')
    active=false;generation++;cancelAnimationFrame(frame)
    clearTimeout(timer)
    controller?.abort()
    worker?.terminate();worker=null
    detector?.close();detector=null
    video.pause()
    video.srcObject?.getTracks().forEach(t=>t.stop())
    video.srcObject=null;preview.hidden=true
    ctx.clearRect(0,0,320,240)
    button.setAttribute('aria-label','开启手势控制')
    button.setAttribute('aria-pressed','false')
    button.removeAttribute('aria-busy')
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
    const filter=gestureFilter()
    let lastTime=0,lastVideo=-1,lastWish=-Infinity,tracking=false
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
      const signal=filter(measureHand(result,video.videoWidth/video.videoHeight||4/3),now)
      if(!signal){release();return}
      tracking=true
      overlay(result.landmarks[0])
      const {mode,value}=signal
      control(signal)
      const percent=Math.round(value*100)
      const text=mode==='open'?'张掌散开':mode==='fist'?'握拳聚合':mode==='spin'?'转速 '+percent+'%':mode==='pinch'?'捏合许愿':'保持姿态'
      if(label.textContent!==text)label.textContent=text
      label.style.setProperty('--level',value)
      if(signal.wish && now-lastWish>1800){celebrate();lastWish=now}
    }
    let busy=false,ready=false,seenFrame=false,requestedAt=0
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
      timer=setTimeout(()=>fail(message+'超时'),ms)
    }
    function loaded(){
      if(!current())return
      ready=true
      stage('等待摄像头画面',12000)
    }
    function receive(result){
      if(!current())return
      busy=false
      if(!seenFrame){
        seenFrame=true
        clearTimeout(timer)
        button.removeAttribute('aria-busy')
        label.textContent='请将手掌放进画面'
      }
      process(result,performance.now())
    }
    async function localDetector(){
      if(!current())return
      worker?.terminate();worker=null
      ready=false;busy=false;seenFrame=false
      stage('切换兼容模式')
      try{
        const {createDetector}=await import('./gesture-model.js')
        if(!current())return
        const instance=await createDetector(stage,controller.signal)
        if(!current()){instance.close();return}
        detector=instance
        loaded()
      }catch(e){fail(e.message?.startsWith('缺少')?e.message:'模型初始化失败')}
    }
    function prepare(){
      if(!window.Worker||!window.OffscreenCanvas||!window.createImageBitmap)return localDetector()
      stage('启动识别线程')
      try{
        const task=worker=new Worker(new URL('./gesture-worker.js',import.meta.url))
        task.onerror=e=>{
          e.preventDefault()
          if(current()&&worker===task)localDetector()
        }
        task.onmessage=({data})=>{
          if(!current()||worker!==task)return
          if(data.error){localDetector();return}
          if(data.message){stage(data.message);return}
          if(data.ready){loaded();return}
          receive(data)
        }
        task.postMessage({})
      }catch{localDetector()}
    }
    function loop(now){
      if(!current())return
      try{
        if(ready && !busy && now-lastTime>50 && video.readyState>=2 && video.currentTime!==lastVideo){
          lastTime=now;lastVideo=video.currentTime
          if(!seenFrame)stage('识别首帧',16000)
          if(worker){
            busy=true;requestedAt=now
            const task=worker
            createImageBitmap(video).then(bitmap=>{
              if(!current()||worker!==task){bitmap.close();return}
              task.postMessage({bitmap,time:now},[bitmap])
            }).catch(()=>{if(worker===task)localDetector()})
          }else receive(detector.detectForVideo(video,now))
        }
        if(now-lastTime>450)release()
        if(seenFrame && ((busy && now-requestedAt>7000)||now-lastTime>10000)){
          fail('摄像头画面中断');return
        }
        frame=requestAnimationFrame(loop)
      }catch{fail('手势识别中断')}
    }
    try{
      controller=new AbortController()
      stage('等待摄像头授权',30000)
      const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:480},height:{ideal:360},facingMode:'user'},audio:false})
      if(!current()){stream.getTracks().forEach(t=>t.stop());return}
      stream.getVideoTracks()[0].onended=()=>fail('摄像头已断开')
      video.muted=true;video.playsInline=true;video.srcObject=stream;preview.hidden=false
      // Some mobile browsers deliver frames before the play promise resolves.
      // Start inference as soon as the first usable video frame arrives.
      video.play().catch(()=>fail('摄像头预览失败'))
      prepare()
      frame=requestAnimationFrame(loop)
    }catch(error){
      if(!current())return
      stop()
      toast(error.name==='NotAllowedError'?'未获摄像头权限，仍可点按和拖动':error.name==='NotFoundError'?'未找到摄像头，仍可点按和拖动':'摄像头未能开启，点手掌重试')
    }
  }
  return {toggle,stop}
}
