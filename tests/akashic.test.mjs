import test from 'node:test'
import assert from 'node:assert/strict'
import { akashicBuild, akashicGiftPose, akashicReveal } from '../src/akashic-model.ts'
import { createForestTyping, forestProgress } from '../src/code-forest-typing.ts'
import { AKASHIC_CODE_GRID, akashicCodeSnow } from '../src/akashic-code-snow.ts'

test('code snow stays in unique grid cells and every column advances on the same clock', () => {
  const { width, height, step } = AKASHIC_CODE_GRID
  for (const [w,h] of [[1440,1000],[351,844],[288,568],[760,390]]) {
    const first=akashicCodeSnow(w,h,0),before=akashicCodeSnow(w,h,step-1),next=akashicCodeSnow(w,h,step)
    assert.deepEqual(before.map(c=>[c.column,c.row,c.text]),first.map(c=>[c.column,c.row,c.text]))
    assert.equal(new Set(next.map(c=>`${c.column}:${c.row}`)).size,next.length)
    assert.ok(next.every(c=>c.column>=0&&c.row>=0&&(c.column+1)*width<=w&&(c.row+1)*height<=h&&c.alpha>0&&c.alpha<=.5))
    const heads=new Map(next.filter(c=>c.head).map(c=>[c.column,c.row]))
    for(const c of first.filter(c=>c.head&&c.row+1<Math.floor(h/height)))assert.equal(heads.get(c.column),c.row+1)
  }
})
test('a snow character remains in place while fading, then disappears after its trail passes', () => {
  const sample=time=>akashicCodeSnow(600,700,time).find(c=>c.column===0&&c.row===0)
  const first=sample(0),half=sample(120),next=sample(240)
  assert.equal(first.text,half.text);assert.equal(first.text,next.text)
  assert.ok(first.alpha>half.alpha&&half.alpha>next.alpha)
  assert.equal(next.head,false)
  assert.equal(sample(240*5),undefined)
  assert.deepEqual(akashicCodeSnow(1,1,0),[])
})

function piano(now,side=0,moving=true){
  const x=side?.68:.32,p=Array.from({length:21},()=>({x,y:.7,z:0}))
  p[0]={x,y:.78,z:0};p[4]={x:x-.08,y:.61,z:0}
  for(const [finger,base]of [5,9,13,17].entries()){
    const px=x+(finger-1.5)*.035,curl=moving?.5+.4*Math.sin(now/130+finger*.9+side*.6):.5
    p[base]={x:px,y:.62,z:0};p[base+1]={x:px,y:.55+curl*.02,z:0};p[base+2]={x:px,y:.50+curl*.05,z:0};p[base+3]={x:px,y:.44+curl*.12,z:0}
  }
  return p
}
function run(detector,start,end,make,step=50){let state;for(let now=start;now<=end;now+=step)state=detector.update(make(now),now);return state}
test('both hands typing accumulate time: reveal after three active seconds and complete at ten',()=>{
  for(const step of [50,100,125]){
    const d=createForestTyping();run(d,0,3100,t=>[piano(t),piano(t,1)],step)
    assert.ok(d.elapsed>=2800&&d.elapsed<=3100)
    assert.equal(forestProgress(2999),0);assert.equal(forestProgress(3000),0)
    assert.ok(forestProgress(5000)>0&&forestProgress(5000)<1)
    run(d,3200,11000,t=>[piano(t),piano(t,1)],step)
    assert.ok(d.elapsed>=10000);assert.equal(forestProgress(d.elapsed),1)
  }
})
test('stationary hands, one hand, sensor jitter and rigid waving do not type',()=>{
  const cases=[
    t=>[piano(t,0,false),piano(t,1,false)],
    t=>[piano(t)],
    t=>[0,1].map(side=>piano(t,side,false).map((p,i)=>({...p,x:p.x+Math.sin(t+i)*.0006,y:p.y+Math.cos(t+i)*.0006}))),
    t=>[0,1].map(side=>piano(t,side,false).map(p=>({x:.5+(p.x-.5)*(1+Math.sin(t/500)*.1)+Math.sin(t/300)*.05,y:.5+(p.y-.5)*(1+Math.sin(t/500)*.1),z:0}))),
  ]
  for(const input of cases){const d=createForestTyping();run(d,0,12000,input);assert.equal(d.elapsed,0)}
})
test('typing pauses on stillness and lost hands, preserves progress, and ignores reordered results',()=>{
  const d=createForestTyping();run(d,0,4200,t=>t%100===0?[piano(t),piano(t,1)]:[piano(t,1),piano(t)])
  assert.ok(d.elapsed>3800)
  run(d,4250,4600,t=>[piano(4200,0),piano(4200,1)])
  const paused=d.elapsed;run(d,4650,7000,t=>[piano(4200,0),piano(4200,1)]);assert.equal(d.elapsed,paused)
  run(d,7050,8000,()=>[]);assert.equal(d.elapsed,paused)
  run(d,8050,10000,t=>[piano(t),piano(t,1)]);assert.ok(d.elapsed>paused+1500)
  d.pause();const before=d.elapsed;d.update([piano(50000),piano(50000,1)],50000);assert.equal(d.elapsed,before)
  d.reset();assert.equal(d.elapsed,0)
})
test('invalid landmarks and a resumed stale frame cannot grant elapsed time',()=>{
  const d=createForestTyping();run(d,0,500,t=>[piano(t),piano(t,1)]);const saved=d.elapsed
  const invalid=piano(600);invalid[8].x=NaN;d.update([invalid,piano(600,1)],600);assert.equal(d.elapsed,saved)
  d.update([piano(60000),piano(60000,1)],60000);assert.equal(d.elapsed,saved)
})

test('growth travels from roots to crown and completes every level', () => {
  for(const progress of [0,.1,.3,.5,.7,.9,1]) {
    const levels=[0,.25,.5,.75,1].map(y=>akashicReveal(progress,y))
    assert.ok(levels.every((v,i)=>i===0||v>=levels[i-1]))
  }
  assert.equal(akashicReveal(.2,0),0);assert.equal(akashicReveal(.2,1),1)
  assert.equal(akashicReveal(0,1),0)
  for(const level of [0,.5,1])assert.equal(akashicReveal(1,level),1)
})
test('assembly finishes foliage, ribbon, ornaments and star in order before gifts appear separately', () => {
  const phases=new Set(),giftStarts=[]
  for(let frame=0;frame<=1000;frame++) {
    const build=akashicBuild(frame/1000);phases.add(build.phase)
    if(build.ribbon>0)assert.equal(build.foliage,1)
    if(build.ornaments>0)assert.equal(build.ribbon,1)
    if(build.star>0)assert.equal(build.ornaments,1)
    build.gifts.forEach((p,i)=>{if(p>0){assert.equal(build.star,1);giftStarts[i]??=frame}})
  }
  assert.deepEqual([...phases],['foliage','ribbon','ornaments','star','gifts','complete'])
  assert.ok(giftStarts.every((start,i)=>i===0||start>giftStarts[i-1]))
  const end=akashicBuild(1);assert.deepEqual([end.foliage,end.ribbon,end.ornaments,end.star,...end.gifts],Array(8).fill(1))
})
test('gift pop overshoots, lifts and settles; reduced motion fades without bouncing', () => {
  assert.equal(akashicGiftPose(0).scale,0)
  const middle=akashicGiftPose(.6);assert.ok(middle.scale>1&&middle.lift>0&&middle.burst>0)
  const end=akashicGiftPose(1);assert.equal(end.scale,1);assert.ok(Math.abs(end.lift)<1e-12);assert.equal(end.tilt,0);assert.equal(end.burst,0)
  for(const p of [0,.3,.7,1]){const reduced=akashicGiftPose(p,true);assert.deepEqual([reduced.scale,reduced.lift,reduced.tilt,reduced.burst],[1,0,0,0]);assert.equal(reduced.alpha,p)}
})
