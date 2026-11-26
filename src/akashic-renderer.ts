import { akashicBuild, akashicGiftPose, akashicReveal, akashicTreeFrame } from './akashic-model'
import { AKASHIC_GIFTS, AKASHIC_GIFT_GROUND, createAkashicGift, type AkashicObjectPoint } from './akashic-gifts'
import { createAkashicStar } from './akashic-star'
import { AKASHIC_CODE_GRID, akashicCodeSnow } from './akashic-code-snow'

type Scene = { time: number; elapsed?: number; progress: number; tree: boolean; reduced: boolean }
type Kind = 'leaf' | 'trunk' | 'ribbon' | 'red' | 'pearl' | 'gold' | 'bulb'
type Voxel = { x: number; y: number; z: number; nx: number; ny: number; nz: number; level: number; order: number; seed: number; kind: Kind }
type Cell = { x: number; y: number; z: number; alpha: number; color: string; char: string }
const fract = (n: number) => n - Math.floor(n)
const random = (n: number) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453)
const clamp = (n: number) => Math.max(0, Math.min(1, n))
const foliage = ['#173e2f','#1c5d3d','#267e4b','#3f9f5e','#61bf7b','#96daa1']
const radius = (t: number, theta = 0) => Math.max(.008, Math.pow(Math.max(0,t),.94) * (.91 + .045*Math.sin(t*Math.PI*22) + .025*Math.sin(theta*9+t*20)))

/** Irregular branch samples share a depth buffer with the wrapping ribbon,
 * spherical ornaments and lights. A fixed composition owns all proportions. */
export function createAkashicRenderer(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  let width = 1, height = 1, ratio = 1
  const voxels: Voxel[] = [], lamps: Voxel[] = []
  const gifts = AKASHIC_GIFTS.map((_,index)=>createAkashicGift(index)), star = createAkashicStar()
  function add(x:number,y:number,z:number,kind:Kind,order=0,nx=x,ny=-.15,nz=z) {
    const norm=Math.hypot(nx,ny,nz)||1
    const point={x,y,z,nx:nx/norm,ny:ny/norm,nz:nz/norm,level:Math.min(1,y),order,kind,seed:voxels.length+1}
    voxels.push(point);return point
  }
  // Sample a volume, not regularly spaced rings: holes and lit tips give the
  // foliage its soft texture while inner needles keep the tree full.
  for(let i=0;i<14500;i++) {
    const t=Math.sqrt(random(i*7+5))*.995, theta=random(i*7+6)*Math.PI*2
    const r=radius(t,theta)*(.77+.25*Math.sqrt(random(i*7+7)))
    add(Math.cos(theta)*r,t,Math.sin(theta)*r,'leaf')
  }
  for(let tier=0;tier<13;tier++) {
    const level=.055+tier*.073, branches=10+tier*2
    for(let branch=0;branch<branches;branch++) for(let step=0;step<12;step++) for(let fan=-2;fan<=2;fan++) {
      const reach=step/11, seed=tier*1300+branch*60+step*5+fan+3
      const theta=branch/branches*Math.PI*2+tier*2.39996+fan*.032*Math.sin(reach*Math.PI)
      const r=Math.pow(level,.94)*(.4+reach*(.62+random(seed)*.06))
      const y=level+.058*reach*reach+(random(seed+200)-.5)*.012
      add(Math.cos(theta)*r,y,Math.sin(theta)*r,'leaf')
    }
  }
  for(let i=0;i<280;i++) {
    const theta=random(i+550)*Math.PI*2,y=.93+random(i+900)*.12
    add(Math.cos(theta)*.065,y,Math.sin(theta)*.065,'trunk')
  }
  // The ribbon is drawn along one continuous helical path, bottom to top.
  for(let i=0;i<1350;i++) {
    const t=.965-i/1349*.91,theta=(1-t)*Math.PI*7.2+.4,r=radius(t,theta)+.055
    for(const dy of [-.006,0,.006]) add(Math.cos(theta)*r,t+dy,Math.sin(theta)*r,'ribbon',i/1349)
  }
  for(let ornament=0;ornament<32;ornament++) {
    const t=.18+Math.sqrt(random(ornament+370))*.75,theta=ornament*2.39996+.8,r=radius(t,theta)+.045
    const cx=Math.cos(theta)*r,cz=Math.sin(theta)*r,size=.034+random(ornament+940)*.018
    const kind:Kind=ornament%6===0?'pearl':ornament%4===0?'gold':'red'
    for(let latitude=0;latitude<9;latitude++) for(let longitude=0;longitude<18;longitude++) {
      const phi=latitude/8*Math.PI,angle=longitude/18*Math.PI*2,nx=Math.sin(phi)*Math.cos(angle),ny=Math.cos(phi),nz=Math.sin(phi)*Math.sin(angle)
      add(cx+nx*size,t+ny*size*.48,cz+nz*size,kind,random(ornament+60),nx,ny,nz)
    }
  }
  for(let i=0;i<88;i++) {
    const t=.1+Math.sqrt(random(i+1600))*.86,theta=i*2.39996,r=radius(t,theta)+.045
    lamps.push(add(Math.cos(theta)*r,t,Math.sin(theta)*r,'bulb',random(i+2130)))
  }
  function glow(x:number,y:number,r:number,color:string,alpha:number) {
    if(alpha<=0)return
    ctx.save();ctx.globalAlpha=alpha;ctx.globalCompositeOperation='screen'
    const gradient=ctx.createRadialGradient(x,y,0,x,y,r)
    gradient.addColorStop(0,color+'b3');gradient.addColorStop(.18,color+'55');gradient.addColorStop(1,color+'00')
    ctx.fillStyle=gradient;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore()
  }
  function background(time:number,reduced:boolean) {
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='10px ui-monospace, monospace'
    for(const cell of akashicCodeSnow(width,height,reduced?0:time*1000)) {
      ctx.globalAlpha=cell.alpha;ctx.fillStyle=cell.head?'#b8d7dc':'#7496a0'
      ctx.fillText(cell.text,(cell.column+.5)*AKASHIC_CODE_GRID.width,(cell.row+.5)*AKASHIC_CODE_GRID.height)
    }
    ctx.restore()
  }
  return {
    resize(w:number,h:number){width=Math.max(1,w);height=Math.max(1,h);ratio=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio)},
    render(scene:Scene) {
      ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height)
      const time=scene.reduced?0:scene.time/1000,treeTime=scene.reduced?0:(scene.elapsed??scene.time)/1000
      background(time,scene.reduced)
      if(scene.tree) {
        const build=akashicBuild(scene.progress),{apex,left,right}=akashicTreeFrame(width/height)
        const treeHeight=(left.y-apex.y)*height,treeHalf=(right.x-left.x)/2*width,cx=width*.5,top=apex.y*height
        const rotation=treeTime*.2+.35,co=Math.cos(rotation),si=Math.sin(rotation)
        const cellHeight=Math.max(4.7,Math.min(11,treeHeight/61)),cellWidth=cellHeight*.64,gridWidth=Math.ceil(width/cellWidth)+1
        const cells=new Map<number,Cell>(),ground=top+treeHeight*AKASHIC_GIFT_GROUND
        const position=(p:{x:number;y:number;z:number})=>{const rx=p.x*co-p.z*si,rz=p.x*si+p.z*co;return{x:cx+rx*treeHalf,y:top+p.y*treeHeight+rz*treeHeight*.075,z:rz}}
        const reveal=(p:Voxel)=>p.kind==='leaf'||p.kind==='trunk'?akashicReveal(build.foliage,p.level):clamp(((p.kind==='ribbon'?build.ribbon:build.ornaments)-p.order*.88)/.12)
        // A diffused pool of light grounds the canopy, without a hard oval base.
        glow(cx,ground-treeHeight*.1,treeHalf*1.25,'#3b7c54',build.foliage*.055)
        for(const p of voxels) {
          const alpha=reveal(p);if(!alpha)continue
          const q=position(p),column=Math.round(q.x/cellWidth),row=Math.round(q.y/cellHeight),key=row*gridWidth+column
          if(q.x<0||q.x>width||q.y<0||q.y>height||(cells.get(key)?.z??-Infinity)>q.z)continue
          const nx=p.nx*co-p.nz*si,nz=p.nx*si+p.nz*co,light=clamp(.32-nx*.23+nz*.48-p.ny*.2+(random(p.seed+320)-.5)*.18)
          let color:string,chars:string
          if(p.kind==='leaf'){color=foliage[Math.min(5,Math.floor(light*6))]!;chars=light>.7?'vWX%&#':light>.4?'vxVw&%':'v:x+'}
          else if(p.kind==='ribbon'){color=light>.7?'#fff0ad':light>.4?'#dfbc6a':'#95814a';chars='~=@#'}
          else if(p.kind==='red'){color=light>.78?'#ffb1a1':light>.5?'#ed766b':light>.3?'#ae4651':'#632e40';chars='oO@%'}
          else if(p.kind==='pearl'){color=light>.7?'#e5f6ef':light>.45?'#a8c8c3':'#557a79';chars='oO#'}
          else if(p.kind==='gold'){color=light>.7?'#ffe3a1':light>.45?'#c4a05e':'#816839';chars='@o%'}
          else if(p.kind==='bulb'){color='#fff3c3';chars='+'}
          else{color=light>.5?'#9a7852':'#534736';chars='|#:'}
          if((p.kind==='leaf'||p.kind==='trunk')&&alpha<.85)color='#e4f2e5'
          const char=chars[Math.floor(random(p.seed)*chars.length)]!
          cells.set(key,{x:column*cellWidth+(random(key+72)-.5)*cellWidth*.24,y:row*cellHeight+(random(key+183)-.5)*cellHeight*.12,z:q.z,alpha,color,char})
        }
        // Gifts and star share the canopy's transform and depth buffer. Near
        // surfaces win per character, including ribbons, side walls and backs.
        const objectCell=(p:AkashicObjectPoint,alpha:number,hue:number,offset:{x:number;y:number;z:number},scale=1,tilt=0)=>{
          if(alpha<=0||scale<=0)return
          const ct=Math.cos(tilt),st=Math.sin(tilt)
          const px=p.x*ct-p.y/.525*st,py=p.x*.525*st+p.y*ct
          const q=position({x:offset.x+px*scale,y:offset.y+py*scale,z:offset.z+p.z*scale})
          const column=Math.round(q.x/cellWidth),row=Math.round(q.y/cellHeight),key=row*gridWidth+column
          if(q.x<0||q.x>width||q.y<0||q.y>height||(cells.get(key)?.z??-Infinity)>q.z)return
          const localNX=p.nx*ct-p.ny*st,ny=p.nx*st+p.ny*ct,nx=localNX*co-p.nz*si,nz=localNX*si+p.nz*co
          const light=clamp(.34-nx*.27+nz*.46-ny*.3+(random(p.seed+320)-.5)*.1)
          const wrapped=p.material==='ribbon'||p.material==='bow',gold=p.material==='star'
          const tint=(wrapped?42:hue)+(gold?10:16)*Math.sin(rotation)+(gold?6:8)*nz
          const color=`hsl(${tint} ${gold||wrapped?78:64}% ${22+light*(gold||wrapped?65:57)}%)`
          const chars=wrapped?(p.material==='bow'?'<>{}#':'|=+#'):(light>.72?'@#%&':light>.44?'xX%*+':'=:;/')
          const char=chars[Math.floor(random(p.seed)*chars.length)]!
          cells.set(key,{x:column*cellWidth,y:row*cellHeight,z:q.z,alpha,color,char})
        }
        // Contact shadows orbit on the same ground plane; the box alone jumps.
        gifts.forEach((points,index)=>{
          const gift=AKASHIC_GIFTS[index]!,pose=akashicGiftPose(build.gifts[index]!,scene.reduced)
          if(pose.alpha<=0)return
          const q=position({x:gift.x,y:AKASHIC_GIFT_GROUND,z:gift.z})
          ctx.save();ctx.globalAlpha=pose.alpha*(.4-pose.lift*2)
          const shadow=ctx.createRadialGradient(q.x,q.y,0,q.x,q.y,gift.width*treeHalf*.85)
          shadow.addColorStop(0,'#000d');shadow.addColorStop(1,'#0000');ctx.fillStyle=shadow
          ctx.beginPath();ctx.ellipse(q.x,q.y,gift.width*treeHalf*.8,gift.width*treeHeight*.035,0,0,Math.PI*2);ctx.fill();ctx.restore()
          const offset={x:gift.x,y:AKASHIC_GIFT_GROUND-pose.lift,z:gift.z}
          for(const p of points)objectCell(p,pose.alpha,gift.hue,offset,pose.scale,pose.tilt)
        })
        if(build.star>0){
          const p=build.star,pop=scene.reduced?1:1+2.2*(p-1)**3+1.2*(p-1)**2
          glow(cx,top-treeHeight*.018,treeHeight*.14,'#ffd979',p*.12)
          for(const point of star)objectCell(point,Math.min(1,p*4),44,{x:0,y:0,z:0},pop)
        }
        ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`500 ${cellHeight}px ui-monospace, monospace`
        for(const cell of cells.values()){ctx.globalAlpha=cell.alpha;ctx.fillStyle=cell.color;ctx.fillText(cell.char,cell.x,cell.y)}
        ctx.globalAlpha=1
        for(const [i,lamp] of lamps.entries()) {
          const alpha=reveal(lamp);if(!alpha)continue
          const q=position(lamp),key=Math.round(q.y/cellHeight)*gridWidth+Math.round(q.x/cellWidth)
          if(q.z<0||(cells.get(key)?.z??-Infinity)>q.z+.035)continue
          const color=i%9===0?'#a2e0de':i%13===0?'#ff9d82':'#ffe6a6',pulse=scene.reduced?1:.7+.3*Math.sin(treeTime*1.6+i*2.7)
          glow(q.x,q.y,cellHeight*2.1,color,alpha*pulse*.72)
          ctx.fillStyle='#fff8db';ctx.globalAlpha=alpha;ctx.beginPath();ctx.arc(q.x,q.y,Math.max(.65,cellHeight*.13),0,Math.PI*2);ctx.fill();ctx.globalAlpha=1
        }

      }

    },
  }
}
