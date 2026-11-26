import test from 'node:test'
import assert from 'node:assert/strict'
import { createCloverField, layoutCloverField, cloverAt, createCloverGame, cloverTime } from '../src/clover-model.ts'
import { createCloverGesture } from '../src/clover-gesture.ts'

function hand(x=.5,y=.4,pinch=false) {
  const p=Array.from({length:21},()=>({x,y:y+.18,z:0}))
  p[0]={x,y:y+.24};p[5]={x:x-.03,y:y+.14};p[9]={x:x+.01,y:y+.13};p[17]={x:x+.1,y:y+.15}
  p[6]={x,y:y+.09};p[8]={x,y};p[4]={x:x+(pinch?.01:.14),y:y+(pinch?.01:.02)}
  return p
}
test('every seeded field hides exactly four clovers and keeps their appearance unbiased',()=>{
  for(let seed=0;seed<100;seed++)for(const count of [100,240,380]){
    const plants=createCloverField(seed,count),lucky=plants.filter(p=>p.leaves===4)
    assert.equal(plants.length,count);assert.equal(lucky.length,4)
    assert.equal(new Set(lucky.map(p=>Math.floor(p.id/count*4))).size,4)
    assert.deepEqual(createCloverField(seed,count),plants)
    for(const p of plants){assert.ok(p.size>=.9&&p.size<=1.06);assert.ok(p.tint>=0&&p.tint<=1)}
  }
  assert.notDeepEqual(createCloverField(1),createCloverField(2))
})
test('all lucky clovers remain visible and selectable at responsive sizes; removal never selects the same plant twice',()=>{
  for(const [w,h,count]of [[1392,800,380],[366,600,100],[296,324,100],[796,243,100]])for(let seed=0;seed<30;seed++){
    const plants=createCloverField(seed,count),layout=layoutCloverField(plants,w,h)
    for(const p of layout){assert.ok(p.x-p.radius>=0&&p.x+p.radius<=w);assert.ok(p.y-p.radius>=0&&p.y+p.radius<=h);assert.equal(cloverAt(plants,layout,p.x,p.y),p.id)}
    const id=plants.find(p=>p.leaves===4).id,p=layout[id];plants[id].removed=true;assert.notEqual(cloverAt(plants,layout,p.x,p.y),id)
    assert.equal(cloverAt(plants,layout,-100,-100),-1)
  }
})
test('win needs four distinct lucky picks; clock pauses and freezes after the final pick',()=>{
  const game=createCloverGame(42,100),lucky=game.plants.filter(p=>p.leaves===4)
  assert.equal(game.pick(lucky[0].id),null);game.tick(900);assert.equal(game.elapsed,0)
  game.start();game.tick(62003);game.pause();game.tick(1000);assert.equal(game.elapsed,62003);assert.equal(cloverTime(game.elapsed),'01:02')
  assert.equal(game.pick(lucky[0].id),null);game.start()
  for(const p of lucky){assert.equal(game.pick(p.id),'lucky');assert.equal(game.pick(p.id),null)}
  assert.equal(game.phase,'won');assert.equal(game.found,4);assert.equal(game.hearts,3);game.tick(1000);assert.equal(game.elapsed,62003)
  assert.equal(game.pick(game.plants.find(p=>p.leaves===3).id),null)
})
test('only wrong plants consume hearts; three mistakes end the game and cannot go negative',()=>{
  const game=createCloverGame(7,100),wrong=game.plants.filter(p=>p.leaves===3);game.start()
  assert.equal(game.pick(-1),null);assert.equal(game.hearts,3)
  for(let i=0;i<3;i++){assert.equal(game.pick(wrong[i].id),'wrong');assert.equal(game.hearts,2-i);assert.equal(game.pick(wrong[i].id),null)}
  assert.equal(game.phase,'lost');assert.equal(game.pick(wrong[3].id),null);assert.equal(game.hearts,0)
})
test('index aims without picking, pinch locks the aim and fires once until released',()=>{
  const g=createCloverGesture();let s
  for(let t=0;t<=250;t+=50){s=g.update([hand()],t);assert.equal(s.pick,null)}
  const aimed=s.aim
  for(let t=300;t<=350;t+=50){s=g.update([hand(.53,.42,true)],t);assert.equal(s.pick,null)}
  s=g.update([hand(.53,.42,true)],400);assert.deepEqual(s.pick,aimed)
  for(let t=450;t<1100;t+=50)assert.equal(g.update([hand(.53,.42,true)],t).pick,null)
  for(let t=1100;t<=1300;t+=50)g.update([hand()],t)
  g.update([hand(.5,.4,true)],1350);assert.ok(g.update([hand(.5,.4,true)],1450).pick)
})
test('closed hand on entry, tracking loss, invalid landmarks and stale input cannot pluck',()=>{
  for(const pause of [false,true]){
    const g=createCloverGesture()
    if(pause){g.update([hand()],0);g.update([hand()],150);g.update([],200)}
    for(let t=250;t<=900;t+=50)assert.equal(g.update([hand(.5,.4,true)],t).pick,null)
    assert.equal(g.update([[{x:NaN,y:0}]],1000).aim,null)
    g.update([hand()],1100);g.update([hand()],1250);assert.equal(g.update([hand(.5,.4,true)],2000).pick,null)
  }
})
