const INK='#102a25', FUR='#e1f0b7'
export type DogPose = 'idle'|'look'|'run'|'brake'|'hit'

/** Eight distinct footfalls, with independent ear, tail and torso movement. */
function sprite(pose: DogPose, frame: number) {
  const canvas=document.createElement('canvas');canvas.width=48;canvas.height=44
  const ctx=canvas.getContext('2d')!
  const rect=(x:number,y:number,w:number,h:number,color=INK)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
  const shape=(points:number[][],color:string)=>{
    ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x!,y!):ctx.moveTo(x!,y!));ctx.closePath();ctx.fill()
  }
  const run=pose==='run', brake=pose==='brake', hit=pose==='hit'
  const phase=run?frame%8:0
  const bob=run?[0,-1,-2,-1,0,-1,-2,-1][phase]!:brake?1:0
  ctx.translate(4,3+bob)
  // Boots alternate extension, passing, lift and landing instead of sliding.
  const feet=run?[[5,34,23,31],[6,35,21,30],[10,35,18,31],[13,34,18,34],[14,31,19,35],[12,30,22,35],[8,31,24,35],[5,34,24,34]][phase]!:brake?[3,35,25,35]:[7,35,20,35]
  for(let i=0;i<4;i+=2){const x=feet[i]!,y=feet[i+1]!-bob;rect(x+2,30,5,Math.max(2,y-29));rect(x,y,9,2);rect(x+1,y-2,7,2)}
  ctx.save()
  const tail=run?[0,-1,-2,-1,0,1,2,1][phase]!:pose==='idle'?(frame%3)-1:0
  ctx.translate(0,tail)
  shape([[8,29],[3,29],[3,26],[1,26],[1,20],[3,20],[3,18],[7,18],[7,20],[5,20],[5,25],[8,25]],INK)
  shape([[7,27],[4,27],[4,25],[3,25],[3,21],[5,21],[5,20],[6,20],[6,22],[5,22],[5,25],[7,25]],FUR)
  ctx.restore()
  shape([[7,24],[9,24],[9,12],[11,12],[11,8],[14,8],[14,5],[23,5],[23,7],[26,7],[26,10],[29,10],[29,12],[35,12],[35,14],[37,14],[37,23],[35,23],[35,25],[26,25],[26,30],[24,30],[24,33],[7,33]],INK)
  shape([[9,25],[11,25],[11,13],[13,13],[13,9],[15,9],[15,7],[22,7],[22,9],[25,9],[25,12],[28,12],[28,14],[34,14],[34,16],[35,16],[35,22],[33,22],[33,23],[25,23],[25,29],[23,29],[23,31],[9,31]],FUR)
  const ear=run?[0,-1,-2,-1,0,1,1,0][phase]!:0
  shape([[14,11],[16,11],[16,21+ear],[14,21+ear],[14,24+ear],[12,24+ear],[12,22+ear],[14,22+ear]],INK)
  rect(13,10,1,10);rect(20,10,1,3)
  const eyeY=pose==='look'||run?11:13
  if(hit){rect(23,eyeY,1,1);rect(25,eyeY,1,1);rect(24,eyeY+1,1,1);rect(23,eyeY+2,1,1);rect(25,eyeY+2,1,1)}
  else if(pose==='idle'&&frame===3)rect(23,eyeY+1,3,1)
  else rect(24,eyeY,2,3)
  rect(32,15,3,3);rect(27,22,3,1)
  rect(10,29,14,2);for(const x of [12,16,20])rect(x,29,1,1,FUR)
  if(run&&phase<4){rect(25,26,4,2);rect(27,24,2,3)}
  if(brake){rect(29,26,3,2);rect(30,25,2,1)}
  return canvas
}

export function createDogSprites() {
  return {
    idle:Array.from({length:4},(_,i)=>sprite('idle',i)),
    look:[sprite('look',0)],
    run:Array.from({length:8},(_,i)=>sprite('run',i)),
    brake:[sprite('brake',0)],
    hit:[sprite('hit',0)],
  }
}
