// The 76-bar loop has its crossfade baked in. Native playback can start
// from the first audio packets while the rest of the file streams.
export function musicPlayer(button,toast){
  const audio=document.getElementById('track'),hint=document.getElementById('hint')
  let blocked=false,paused=false,attempt=0
  function update(){
    const playing=!audio.paused && audio.readyState>=2
    button.setAttribute('aria-pressed',String(playing))
    button.setAttribute('aria-busy',String(!audio.paused&&!playing))
    button.setAttribute('aria-label',playing?'暂停音乐':'播放 Good Things')
    hint.classList.toggle('unlock',blocked)
    hint.textContent=blocked?'轻触任意处，聆听音乐':'轻点散开 · 拖动旋转'
  }
  async function play(){
    const token=++attempt
    paused=false
    try{
      if(audio.error)audio.load()
      await audio.play()
      if(token!==attempt)return
      blocked=false
    }catch(e){
      if(token!==attempt)return
      blocked=e.name==='NotAllowedError'
      if(!blocked && e.name!=='AbortError')toast('音乐未能播放，点音符重试')
    }
    update()
  }
  audio.onplaying=()=>{blocked=false;update()}
  audio.onpause=audio.onwaiting=update
  button.onclick=()=>{
    if(audio.paused||blocked){play();return}
    attempt++;paused=true;audio.pause();update()
  }
  play()
  return ()=>{
    if(!blocked||paused)return false
    play()
    return true
  }
}
