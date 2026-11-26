/** Surfaces use the tree's coordinates: x/z in canopy half-widths, y in
 * tree heights. Nothing here is a screen-space sprite or a filled polygon. */
export type AkashicObjectPoint = {
  x: number; y: number; z: number; nx: number; ny: number; nz: number
  seed: number; material: 'paper' | 'ribbon' | 'bow' | 'star'
}
export const AKASHIC_GIFTS = [
  { x: -.69, z: .59, width: .36, height: .15, yaw: -.24, hue: 211 },
  { x: .64, z: .65, width: .39, height: .16, yaw: .32, hue: 342 },
  { x: .64, z: -.63, width: .38, height: .135, yaw: -.18, hue: 165 },
  { x: -.65, z: -.62, width: .31, height: .12, yaw: .4, hue: 33 },
] as const
export const AKASHIC_GIFT_GROUND = 1.055

/** Six sampled faces with raised wrapping bands and volumetric ribbon loops. */
export function createAkashicGift(index: number): AkashicObjectPoint[] {
  const gift = AKASHIC_GIFTS[index]!, points: AkashicObjectPoint[] = []
  const w = gift.width, h = gift.height, d = w * .76, co = Math.cos(gift.yaw), si = Math.sin(gift.yaw)
  const add = (x:number,y:number,z:number,nx:number,ny:number,nz:number,material:AkashicObjectPoint['material']) => {
    points.push({x:x*co-z*si,y,z:x*si+z*co,nx:nx*co-nz*si,ny,nz:nx*si+nz*co,seed:points.length+index*10000,material})
  }
  // Dense samples resolve onto the same character grid as the tree. Bands are
  // part of every face, so the back remains wrapped during a full revolution.
  const steps = 34
  for (const side of [-1,1]) for(let row=0;row<=steps;row++) for(let col=0;col<=steps;col++) {
    const u=col/steps-.5,v=row/steps
    let ribbon=Math.abs(u)<.085 || Math.abs(v-.5)<.065
    add(u*w,-v*h,side*d/2,0,0,side,ribbon?'ribbon':'paper')
    ribbon=Math.abs(u)<.085 || Math.abs(v-.5)<.065
    add(side*w/2,-v*h,u*d,side,0,0,ribbon?'ribbon':'paper')
    ribbon=Math.abs(u)<.085 || Math.abs(v-.5)<.085
    add(u*w,side<0?-h:0,(v-.5)*d,0,side,0,ribbon?'ribbon':'paper')
  }
  // Tubular loops have thickness and normals, including when seen edge-on.
  for(const side of [-1,1]) for(let i=0;i<96;i++) {
    const t=i/95*Math.PI*2,s=Math.sin(t/2),x=side*w*.42*s,y=-h-w*.12*s*(1+Math.sin(t)),z=d*.14*Math.sin(t)
    for(let ring=0;ring<8;ring++) {
      const a=ring/8*Math.PI*2,ny=Math.cos(a),nz=Math.sin(a)
      add(x,y+ny*w*.014,z+nz*w*.026,0,ny,nz,'bow')
    }
  }
  for(let latitude=0;latitude<8;latitude++) for(let longitude=0;longitude<16;longitude++) {
    const p=latitude/7*Math.PI,a=longitude/16*Math.PI*2,nx=Math.sin(p)*Math.cos(a),ny=Math.cos(p),nz=Math.sin(p)*Math.sin(a)
    add(nx*w*.07,-h+ny*w*.025,nz*w*.07,nx,ny,nz,'bow')
  }
  return points
}
