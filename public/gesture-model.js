// The model, scripts and matching WebAssembly build all ship with this site.
export async function createDetector(report,signal){
  const base=new URL('./vision/',import.meta.url)
  report('准备识别组件')
  const {FilesetResolver,HandLandmarker}=await import('./vision/vision_bundle.mjs')
  const files=await FilesetResolver.forVisionTasks(base.href.slice(0,-1))
  const total=[0,0],loaded=[0,0]
  async function read(url,index){
    const response=await fetch(url,{signal,cache:'force-cache',mode:'same-origin'})
    if(!response.ok || response.headers.get('content-type')?.includes('text/html')){
      throw Error('缺少'+(index?'识别模型':'识别组件'))
    }
    total[index]=Number(response.headers.get('content-length'))
    if(!response.body)return new Uint8Array(await response.arrayBuffer())
    const reader=response.body.getReader(),chunks=[]
    let percent=-1
    for(;;){
      const {value,done}=await reader.read()
      if(done)break
      chunks.push(value)
      loaded[index]+=value.length
      const bytes=loaded[0]+loaded[1]
      const progress=total[0]&&total[1]?Math.min(100,Math.floor(bytes*100/(total[0]+total[1]))):0
      if(progress!==percent){
        percent=progress
        report(progress?'载入手势 '+progress+'%':'读取本地资源')
      }
    }
    const data=new Uint8Array(loaded[index])
    let offset=0
    for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.length}
    return data
  }
  const [wasm,modelAssetBuffer]=await Promise.all([
    read(files.wasmBinaryPath,0),read(new URL('hand_landmarker.task',base),1)
  ])
  if(wasm[0]!==0 || wasm[1]!==97 || modelAssetBuffer.length<1000000)throw Error('识别资源不完整')
  report('初始化识别模型')
  const wasmUrl=URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}))
  try{
    return await HandLandmarker.createFromOptions({...files,wasmBinaryPath:wasmUrl},{
      baseOptions:{modelAssetBuffer,delegate:'CPU'},runningMode:'VIDEO',
      numHands:2,minHandDetectionConfidence:.56,minTrackingConfidence:.55
    })
  }finally{URL.revokeObjectURL(wasmUrl)}
}
