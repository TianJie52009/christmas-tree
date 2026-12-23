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
  let generation=0,active=false,frame=0,worker,detector,controller,timer
  const edges=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]]
  function stop(){
    spin(false)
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
        if(ready && !busy && now-lastTime>75 && video.readyState>=2 && video.currentTime!==lastVideo){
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
        if(now-lastTime>450 && lastPose){spin(false);lastPose='';stable=0;lastX=null}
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
