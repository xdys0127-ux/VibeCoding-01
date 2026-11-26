import type { ScarfFace } from './scarf-model'
import { publicAsset } from './public-asset'

/** Optional hood alignment cannot stop the hand worker or the camera stream. */
export function createForestFace(result: (face: ScarfFace | null) => void) {
  let worker: Worker | null=null, closed=false, ready=false, busy=false, timer=0,last=-Infinity,frame=-1
  const close=()=>{closed=true;clearTimeout(timer);worker?.terminate();worker=null;ready=busy=false}
  try {
    worker=new Worker(publicAsset('vision/forest-face-worker.js'),{type:'classic',name:'Code Forest hood'})
    worker.onmessage=event=>{
      if(closed)return
      if(event.data.type==='ready'){clearTimeout(timer);ready=true}
      else if(event.data.type==='result'){clearTimeout(timer);busy=false;result(event.data.face)}
      else if(event.data.type==='error'){result(null);close()}
    }
    worker.onerror=event=>{event.preventDefault();result(null);close()}
    worker.postMessage({type:'init'});timer=window.setTimeout(close,25000)
  }catch{close()}
  return {close,detect(video:HTMLVideoElement,now:number){
    if(closed||!ready||busy||!worker||video.readyState<2||!video.videoWidth||now-last<200||frame===video.currentTime)return
    busy=true;last=now;frame=video.currentTime
    const task=worker,scale=Math.min(1,384/Math.max(video.videoWidth,video.videoHeight))
    timer=window.setTimeout(()=>{result(null);close()},5000)
    void createImageBitmap(video,{resizeWidth:Math.max(1,Math.round(video.videoWidth*scale)),resizeHeight:Math.max(1,Math.round(video.videoHeight*scale))}).then(image=>{
      if(closed||worker!==task){image.close();return}
      try{task.postMessage({type:'frame',image,timestamp:now},[image])}catch{image.close();close()}
    }).catch(close)
  }}
}
