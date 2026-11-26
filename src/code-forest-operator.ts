import type { ForestPoint } from './code-forest-typing'
import type { ScarfFace } from './scarf-model'

type Point = { x: number; y: number }
type OperatorScene = { video: HTMLVideoElement; live: boolean; hands: ForestPoint[][]; face: ScarfFace | null; flashes: number[]; time: number; typing: boolean }
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n))
export function createForestOperator(canvas:HTMLCanvasElement){
  const ctx=canvas.getContext('2d')!;let width=1,height=1,ratio=1,hood:{x:number;y:number;w:number;h:number;angle:number}|null=null
  const polygon=(points:Point[])=>{ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath()}
  return{
    resize(w:number,h:number){width=Math.max(1,w);height=Math.max(1,h);ratio=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio)},
    render(scene:OperatorScene){
      ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height)
      const vw=scene.video.videoWidth||640,vh=scene.video.videoHeight||480,scale=Math.min(width/vw,height*.78/vh)
      const box={x:(width-vw*scale)/2,y:height*.12+(height*.64-vh*scale)/2,w:vw*scale,h:vh*scale}
      const project=(p:Point):Point=>({x:box.x+(1-p.x)*box.w,y:box.y+p.y*box.h})
      const video=()=>{if(scene.live&&scene.video.readyState>=2){ctx.save();ctx.translate(box.x+box.w,box.y);ctx.scale(-1,1);ctx.drawImage(scene.video,0,0,box.w,box.h);ctx.restore()}}
      video()
      ctx.fillStyle='#020b08a8';ctx.fillRect(0,0,width,height)
      const face=scene.face
      let target={x:width*.5,y:box.y+box.h*.32,w:box.w*.23,h:box.h*.34,angle:0}
      if(face&&Object.values(face).every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))){
        const a=project(face.left),b=project(face.right),top=project(face.forehead),chin=project(face.chin)
        target={x:(a.x+b.x)/2,y:(top.y+chin.y)/2,w:clamp(Math.hypot(a.x-b.x,a.y-b.y),box.w*.12,box.w*.5),h:clamp(Math.hypot(top.x-chin.x,top.y-chin.y),box.h*.18,box.h*.7),angle:Math.atan2(chin.x-top.x,chin.y-top.y)*-1}
      }
      if(!hood)hood=target
      else for(const key of ['x','y','w','h','angle'] as const)hood[key]+= (target[key]-hood[key])*.3
      const {x,y,w,h,angle}=hood
      ctx.save();ctx.translate(x,y);ctx.rotate(angle)
      const cloth=ctx.createLinearGradient(-w,-h,w,h*2);cloth.addColorStop(0,'#202727');cloth.addColorStop(.35,'#080b0d');cloth.addColorStop(.7,'#151a1d');cloth.addColorStop(1,'#030608')
      // Shoulders, chest and lowered sleeves: black fabric over the real torso.
      ctx.beginPath();ctx.moveTo(-w*.53,h*.36);ctx.bezierCurveTo(-w*1.2,h*.56,-w*1.9,h*.62,-w*1.95,h*1.8);ctx.lineTo(w*1.95,h*1.8);ctx.bezierCurveTo(w*1.9,h*.62,w*1.2,h*.56,w*.53,h*.36);ctx.closePath();ctx.fillStyle=cloth;ctx.fill()
      ctx.strokeStyle='#68777644';ctx.lineWidth=Math.max(.7,w*.008);ctx.stroke()
      // Deep hood with an open face aperture. The aperture shows the real face.
      ctx.beginPath();ctx.moveTo(0,-h*.95);ctx.bezierCurveTo(-w*.8,-h*.95,-w*1.02,-h*.3,-w*.76,h*.55);ctx.quadraticCurveTo(0,h*.85,w*.76,h*.55);ctx.bezierCurveTo(w*1.02,-h*.3,w*.8,-h*.95,0,-h*.95);ctx.closePath();ctx.fillStyle=cloth;ctx.fill();ctx.stroke()
      ctx.save();ctx.beginPath();ctx.moveTo(0,-h*.62);ctx.bezierCurveTo(-w*.45,-h*.62,-w*.54,-h*.18,-w*.43,h*.32);ctx.quadraticCurveTo(0,h*.68,w*.43,h*.32);ctx.bezierCurveTo(w*.54,-h*.18,w*.45,-h*.62,0,-h*.62);ctx.closePath();ctx.clip()
      // Undo the local hood transform so camera pixels remain correctly aligned.
      ctx.rotate(-angle);ctx.translate(-x,-y);video();ctx.translate(x,y);ctx.rotate(angle)
      const shade=ctx.createLinearGradient(0,-h*.65,0,h*.55);shade.addColorStop(0,'#000e');shade.addColorStop(.55,'#0003');shade.addColorStop(1,'#02100b88');ctx.fillStyle=shade;ctx.fillRect(-w,-h,w*2,h*2);ctx.restore()
      ctx.beginPath();ctx.moveTo(-w*.46,h*.45);ctx.lineTo(-w*.37,h*1.15);ctx.moveTo(w*.46,h*.45);ctx.lineTo(w*.37,h*1.1);ctx.strokeStyle='#52615b';ctx.lineWidth=Math.max(1,w*.012);ctx.stroke()
      ctx.font=`${Math.max(10,w*.16)}px ui-monospace,monospace`;ctx.textAlign='center';ctx.fillStyle='#749d8655';ctx.fillText('</>',0,h*1.08)
      ctx.restore()
      const tips=scene.hands.flatMap(hand=>[8,12,16,20].map(i=>hand[i]).filter((p):p is ForestPoint=>!!p)).map(project)
      const lo=tips.length?Math.min(...tips.map(p=>p.x)):width*.24,hi=tips.length?Math.max(...tips.map(p=>p.x)):width*.76
      const kw=clamp(hi-lo+width*.25,width*.58,width*.94),cx=clamp((lo+hi)/2,kw/2+3,width-kw/2-3)
      const ky=clamp(tips.length?Math.max(...tips.map(p=>p.y))+height*.015:box.y+box.h*.84,height*.37,height*.78),kh=Math.min(height*.14,kw*.31)
      const corners=[{x:cx-kw*.42,y:ky},{x:cx+kw*.42,y:ky},{x:cx+kw*.5,y:ky+kh},{x:cx-kw*.5,y:ky+kh}]
      polygon([{...corners[3]!},{...corners[2]!},{x:corners[2]!.x,y:corners[2]!.y+7},{x:corners[3]!.x,y:corners[3]!.y+7}]);ctx.fillStyle='#111c1b';ctx.fill()
      polygon(corners);ctx.fillStyle='#0b1716ed';ctx.fill();ctx.strokeStyle=scene.typing?'#9adfc8aa':'#709d8e66';ctx.lineWidth=1;ctx.stroke()
      const keyPoint=(u:number,v:number)=>({x:cx+(u-.5)*kw*(.84+.16*v),y:ky+kh*v})
      const rows=['1234567890-=','QWERTYUIOP[]','ASDFGHJKL;','ZXCVBNM,./']
      rows.forEach((row,r)=>Array.from(row).forEach((label,c)=>{
        const offset=(12-row.length)/2,u=(c+offset+.12)/12,v=(r+.12)/4
        const pts=[keyPoint(u,v),keyPoint(u+.065,v),keyPoint(u+.065,v+.18),keyPoint(u,v+.18)]
        const finger=(c+r*3)%8,on=scene.time-(scene.flashes[finger]??-Infinity)<180
        polygon(pts);ctx.fillStyle=on?'#639d83':'#1c302b';ctx.fill();ctx.strokeStyle=on?'#c4ffdb':'#355a4b';ctx.lineWidth=.6;ctx.stroke()
        const p=keyPoint(u+.033,v+.13);ctx.font=`${clamp(kw/40,5,10)}px ui-monospace,monospace`;ctx.textAlign='center';ctx.fillStyle=on?'#e6fff1':'#8fb3a3';ctx.fillText(label,p.x,p.y)
      }))
      // Restore the real hands on top of the outfit, then show fingertip pulses.
      for(const hand of scene.hands){
        if(hand.length<21)continue
        const points=[0,1,2,3,4,5,8,12,16,20,17].map(i=>project(hand[i]!))
        ctx.save();polygon(points);ctx.clip();video();ctx.restore()
      }
      tips.forEach((p,i)=>{if(scene.time-(scene.flashes[i]??-Infinity)>200)return;ctx.beginPath();ctx.arc(p.x,p.y,Math.max(3,width*.008),0,Math.PI*2);ctx.strokeStyle='#b9ffd9';ctx.lineWidth=1;ctx.stroke()})
      const fade=ctx.createLinearGradient(0,height*.85,0,height);fade.addColorStop(0,'#03070900');fade.addColorStop(1,'#030709');ctx.fillStyle=fade;ctx.fillRect(0,height*.85,width,height*.15)
    },
  }
}
