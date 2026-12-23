// Classic worker: the MediaPipe runtime loads its local script via importScripts.
let detector
self.onmessage=async({data})=>{
  const {bitmap,time}=data
  try{
    if(!bitmap){
      const {createDetector}=await import('./gesture-model.js')
      detector=await createDetector(message=>self.postMessage({message}))
      self.postMessage({ready:true})
    }else{
      const {landmarks,worldLandmarks,handedness}=detector.detectForVideo(bitmap,time)
      self.postMessage({landmarks,worldLandmarks,handedness})
    }
  }catch(error){
    self.postMessage({error:error.message||'手势初始化失败'})
  }finally{bitmap?.close()}
}
