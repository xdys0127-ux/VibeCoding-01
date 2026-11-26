export type PlushKind = 'chiikawa' | 'usagi' | 'hachiware'
export type ClawPhase = 'ready' | 'descending' | 'closing' | 'lifting' | 'carrying' | 'opening' | 'delivering' | 'returning'
export type PlushStatus = 'resting' | 'held' | 'falling' | 'chute' | 'won' | 'collected'
export type Plush = { id:number;kind:PlushKind;x:number;y:number;z:number;scale:number;yaw:number;tiltX:number;tiltZ:number;vx:number;vy:number;vz:number;status:PlushStatus }
export const BED_Y=1.4
export const REST_Y=4.3
export const CHUTE={x:-1.2,z:.85}
const HOME={x:-.1,z:-.05}
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n))
const smooth=(t:number)=>{const n=clamp(t,0,1);return n*n*(3-2*n)}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const durations:Record<Exclude<ClawPhase,'ready'>,number>={descending:1.45,closing:.8,lifting:1.5,carrying:1.45,opening:.65,delivering:1.75,returning:1.1}

/** The automatic cycle owns the claw until it returns. Rendering never changes game rules. */
export class ClawGame {
  phase:ClawPhase='ready'
  phaseTime=0
  clock=0
  claw={x:HOME.x,y:REST_Y,z:HOME.z,closed:0}
  plushes:Plush[]=[]
  wins:Record<PlushKind,number>={chiikawa:0,usagi:0,hachiware:0}
  attempts=0
  result:'none'|'caught'|'slipped'|'missed'|'won'='none'
  lastWon:PlushKind|null=null
  heldId:number|null=null
  private candidate:Plush|null=null
  private grip:'stable'|'unstable'|'empty'='empty'
  private dropY=2
  private phaseStart={x:0,y:0,z:0,closed:0}
  private offset={x:0,y:0,z:0}
  private slipAt=.6
  private released=false
  private random:()=>number
  constructor(random:()=>number=Math.random){this.random=random;this.refill()}
  get busy(){return this.phase!=='ready'}
  get totalWon(){return this.wins.chiikawa+this.wins.usagi+this.wins.hachiware}
  get remaining(){return this.plushes.filter(p=>p.status!=='won'&&p.status!=='collected').length}
  refill(){
    if(this.busy)return false
    const positions=[[-1.1,-.92],[0,-.92],[1.1,-.92],[-1.1,-.05],[-.1,-.05],[1.05,-.05],[-.3,.83],[.55,.83],[1.3,.8]]
    const kinds:PlushKind[]=['usagi','hachiware','chiikawa','hachiware','chiikawa','usagi','usagi','chiikawa','hachiware']
    this.plushes=positions.map(([x,z],id)=>({id,kind:kinds[id]!,x:x!,z:z!,y:BED_Y,scale:.68,yaw:(this.random()-.5)*.4,tiltX:0,tiltZ:0,vx:0,vy:0,vz:0,status:'resting'}))
    this.claw={x:HOME.x,y:REST_Y,z:HOME.z,closed:0};this.wins={chiikawa:0,usagi:0,hachiware:0};this.attempts=0;this.heldId=null;this.result='none';this.lastWon=null;return true
  }
  move(x:number,z:number,dt:number){
    if(this.busy)return
    const length=Math.hypot(x,z)||1
    this.claw.x=clamp(this.claw.x+x/Math.max(1,length)*1.5*dt,-1.5,1.5)
    this.claw.z=clamp(this.claw.z+z/Math.max(1,length)*1.5*dt,-1.05,1.05)
  }
  private enter(phase:ClawPhase){this.phase=phase;this.phaseTime=0;this.phaseStart={...this.claw}}
  drop(){
    if(this.busy||!this.remaining)return false
    this.attempts++;this.result='none';this.lastWon=null;this.released=false;this.heldId=null
    let nearest=.44;this.candidate=null
    for(const plush of this.plushes){
      const distance=Math.hypot(plush.x-this.claw.x,plush.z-this.claw.z)
      if(plush.status==='resting'&&distance<nearest){nearest=distance;this.candidate=plush}
    }
    const alignment=1-nearest/.44, roll=this.random()
    this.grip=!this.candidate?'empty':roll<.18+alignment*.66?'stable':roll<.96?'unstable':'empty'
    this.slipAt=.4+this.random()*.65
    this.dropY=this.candidate?this.candidate.y+.84*this.candidate.scale+.58:BED_Y+.6
    this.enter('descending');return true
  }
  private release(slip:boolean){
    const plush=this.plushes.find(p=>p.id===this.heldId)
    if(plush){
      plush.status=slip?'falling':'chute';plush.vx=slip?(this.random()-.5)*.5:0;plush.vz=slip?(this.random()-.5)*.35:0;plush.vy=slip?.4:0
      if(!slip){plush.x=CHUTE.x;plush.z=CHUTE.z}
      else this.result='slipped'
    }
    this.heldId=null
  }
  update(dt:number){
    // Bound the simulation step so background tabs never fast-forward a grab.
    dt=Math.min(.04,Math.max(0,dt));this.clock+=dt
    if(this.busy){
      this.phaseTime+=dt
      const progress=clamp(this.phaseTime/durations[this.phase as Exclude<ClawPhase,'ready'>],0,1),t=smooth(progress)
      switch(this.phase){
        case 'descending':
          this.claw.y=mix(REST_Y,this.dropY,t)
          if(progress===1)this.enter('closing')
          break
        case 'closing':
          this.claw.closed=mix(0,this.grip==='empty'?1:.74,t)
          if(progress===1){
            if(this.candidate&&this.grip!=='empty'){
              this.heldId=this.candidate.id;this.candidate.status='held';this.result='caught'
              this.offset={x:this.candidate.x-this.claw.x,y:this.candidate.y-this.claw.y,z:this.candidate.z-this.claw.z}
            }else this.result='missed'
            this.enter('lifting')
          }
          break
        case 'lifting':
          this.claw.y=mix(this.dropY,REST_Y,t)
          if(this.grip==='unstable'&&this.heldId!==null&&this.phaseTime>=this.slipAt)this.release(true)
          if(progress===1)this.enter('carrying')
          break
        case 'carrying':
          this.claw.x=mix(this.phaseStart.x,CHUTE.x-(this.heldId===null?0:this.offset.x),t)
          this.claw.z=mix(this.phaseStart.z,CHUTE.z-(this.heldId===null?0:this.offset.z),t)
          if(progress===1)this.enter('opening')
          break
        case 'opening':
          this.claw.closed=mix(this.phaseStart.closed,0,t)
          if(progress>.45&&!this.released){this.release(false);this.released=true}
          if(progress===1)this.enter('delivering')
          break
        case 'delivering':
          if(progress===1&&!this.plushes.some(p=>p.status==='chute'))this.enter('returning')
          break
        case 'returning':
          this.claw.x=mix(this.phaseStart.x,HOME.x,t);this.claw.z=mix(this.phaseStart.z,HOME.z,t)
          if(progress===1)this.enter('ready')
          break
      }
    }
    const held=this.plushes.find(p=>p.id===this.heldId)
    if(held){
      held.x=this.claw.x+this.offset.x;held.y=this.claw.y+this.offset.y;held.z=this.claw.z+this.offset.z
      const wobble=this.grip==='unstable'?.12:.035
      held.tiltX=Math.sin(this.clock*5)*wobble;held.tiltZ=Math.cos(this.clock*4)*wobble
    }
    for(const p of this.plushes){
      if(p.status==='falling'){
        p.vy-=7.5*dt;p.y+=p.vy*dt;p.x=clamp(p.x+p.vx*dt,-1.4,1.4);p.z=clamp(p.z+p.vz*dt,-1.05,1.05)
        p.tiltX=Math.sin(this.clock*8)*.15;p.tiltZ=Math.cos(this.clock*6)*.18
        if(p.y<=BED_Y){p.y=BED_Y;p.vy=Math.abs(p.vy)*.2;if(p.vy<.65){p.status='resting';p.tiltX=p.tiltZ=0}}
      }else if(p.status==='chute'){
        if(p.y>.34){p.vy-=7.5*dt;p.y=Math.max(.34,p.y+p.vy*dt);p.tiltX=-Math.PI/2*smooth((1.45-p.y)/1.05)}
        else{
          p.tiltX=-Math.PI/2;p.tiltZ=0;p.yaw=0;p.z=Math.min(2.85,p.z+2.5*dt)
          if(p.z===2.85){
            for(const previous of this.plushes)if(previous.status==='won')previous.status='collected'
            p.status='won';this.wins[p.kind]++;this.lastWon=p.kind;this.result='won'
          }
        }
      }
    }
  }
}
