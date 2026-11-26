export type ForestPoint = { x: number; y: number; z?: number }
export const FOREST_REVEAL_MS = 3000
export const FOREST_COMPLETE_MS = 10000
export function forestProgress(elapsed: number) { return Math.max(0, Math.min(1, (elapsed - FOREST_REVEAL_MS) / (FOREST_COMPLETE_MS - FOREST_REVEAL_MS))) }
type HandSample = { wrist: ForestPoint; flex: number[] }
type Track = HandSample & { anchor: number[]; moved: number; fingers: number[] }
const finite = (p: ForestPoint) => Number.isFinite(p.x) && Number.isFinite(p.y) && (p.z === undefined || Number.isFinite(p.z))
function sample(points: ForestPoint[], aspect: number): HandSample | null {
  if (points.length < 21 || !points.every(finite)) return null
  const distance = (a: ForestPoint,b: ForestPoint) => Math.hypot((a.x-b.x)*aspect,a.y-b.y,((a.z??0)-(b.z??0))*aspect)
  const palm = (distance(points[0]!,points[9]!)+distance(points[5]!,points[17]!))*.5
  if(palm<.035 || palm>.6)return null
  const flex=[8,12,16,20].map(tip=>distance(points[tip]!,points[tip-3]!)/palm)
  return{wrist:{...points[0]!},flex}
}

/** Palm-relative finger extension ignores translation, rotation and camera
 * distance. Both hands must articulate; rigid waving and holding still do not
 * start the clock. Missing/stale frames never earn time. */
export function createForestTyping() {
  let tracks: Track[] = [], last = -Infinity, total = 0, wasTyping = false, lastMotion = -Infinity
  let flashes = Array(8).fill(-Infinity) as number[]
  const pause = () => { tracks=[];last=-Infinity;wasTyping=false;lastMotion=-Infinity }
  return {
    get elapsed() { return total },
    get flashes() { return flashes },
    get lastMotion() { return lastMotion },
    pause,
    reset() { total=0;flashes=Array(8).fill(-Infinity);pause() },
    manual(milliseconds: number) { if(Number.isFinite(milliseconds))total+=Math.max(0,Math.min(100,milliseconds)) },
    update(hands: ForestPoint[][], now: number, aspect=4/3) {
      const samples=hands.slice(0,2).map(p=>sample(p,aspect)).filter((p):p is HandSample=>!!p)
      const dt=now-last
      if(samples.length!==2 || !Number.isFinite(now) || dt<=0){pause();return{typing:false,elapsed:total,hands:samples.length}}
      if(tracks.length===2){
        const cost=(a:HandSample,b:Track)=>Math.hypot((a.wrist.x-b.wrist.x)*aspect,a.wrist.y-b.wrist.y)
        if(cost(samples[0]!,tracks[1]!)+cost(samples[1]!,tracks[0]!)<cost(samples[0]!,tracks[0]!)+cost(samples[1]!,tracks[1]!))samples.reverse()
      }
      if(tracks.length!==2 || dt>300 || samples.some((s,i)=>Math.hypot((s.wrist.x-tracks[i]!.wrist.x)*aspect,s.wrist.y-tracks[i]!.wrist.y)>.28)){
        tracks=samples.map(s=>({...s,anchor:[...s.flex],moved:-Infinity,fingers:Array(4).fill(-Infinity)}));last=now;wasTyping=false
        return{typing:false,elapsed:total,hands:2}
      }
      samples.forEach((s,hand)=>{
        const previous=tracks[hand]!
        s.flex.forEach((value,finger)=>{
          const smoothed=previous.flex[finger]!*.25+value*.75
          const change=Math.abs(smoothed-previous.anchor[finger]!)
          if(change>.055 && change<.65){
            previous.anchor[finger]=smoothed;previous.fingers[finger]=now;previous.moved=now;lastMotion=now;flashes[hand*4+finger]=now
          }
          previous.flex[finger]=smoothed
        })
        previous.wrist=s.wrist
      })
      const typing=tracks.every(t=>now-t.moved<800)&&now-lastMotion<180
      if(typing&&wasTyping)total+=Math.min(200,dt)
      last=now;wasTyping=typing
      return{typing,elapsed:total,hands:2}
    },
  }
}
